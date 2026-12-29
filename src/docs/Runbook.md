---
title: Runbook — Troubleshooting, Restore & Server Migration
description: Step-by-step procedures for when something is down, for restoring the database from a backup, and for moving one service or the whole stack to another server.
category: Operations
author: Travingat Engineering
updatedAt: 2026-12-29
---

# Runbook — Troubleshooting, Restore & Server Migration

Use this page when production is down, when you need to restore the database, or when you're moving services to a new server. How the system fits together is covered in [Architecture](/tech-docs/Techstack) and [Servers & Network](/tech-docs/Servers-and-Network).

> **Rule for every procedure here:** take a fresh database dump _before_ you change anything:
>
> ```bash
> docker exec travingat-db pg_dump -U travingat_user -Fc travingat_prod > ~/backups/before-<what>-$(date +%F_%H%M).dump && ls -lh ~/backups/ | tail -3
> ```
>
> The `>` matters: it writes the dump to a file on the server. A dump of a few MB is normal; 0 bytes means it failed.

---

## 0. Quick reference

| Thing                              | Where                                                                                                                                                                                                                                                                                                                                                                              |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Servers                            | **Main** (the public app: API, landing, Postgres, Redis, Celery maintenance/email/beat), **media** (photo workers) and **load-test** (admin, Grafana, Prometheus, Loki, Uptime Kuma, CI runners), joined by WireGuard: main `10.8.0.1`, media `10.8.0.2`, load-test `10.8.0.3`. IPs: each repo's `SSH_HOST` / `MEDIA_SSH_HOST` secret (admin's `SSH_HOST` is the load-test server) |
| SSH                                | `ssh -i <deploy key> root@<server-ip>` (the same key works on all three; password login is off)                                                                                                                                                                                                                                                                                    |
| WireGuard                          | `wg show` on any server: each lists the other two peers and their last handshake (should be under 2 minutes). From media or load-test: `ping 10.8.0.1`                                                                                                                                                                                                                             |
| Code on the servers                | Main: `/root/travingat/backend`, `/root/travingat/travingat-landing`. Load-test: `/root/travingat/travingat-admin` (copied by CI with rsync, no git), `/root/travingat/monitoring`. Media: `/root/travingat/backend` (copied by CI)                                                                                                                                                |
| Env files                          | `.env.prod` in each repo folder, with master copies `~/.env.backend`, `~/.env.landing` on main and `~/.env.admin` on the load-test server (the deploy restores `.env.prod` from these). Monitoring on the load-test server: `/root/travingat/monitoring/.env` and `metrics-token` (must match `METRICS_TOKEN` in the backend env)                                                  |
| Containers on main                 | `travingat-backend`, `travingat-db`, `travingat-redis`, `travingat-celery-maintenance`, `travingat-celery-email`, `travingat-celery-beat`, `nginx-proxy`, `travingat-landing`, `travingat-landing-2`, `travingat-landing-3`, the exporters, `travingat-promtail`                                                                                                                   |
| Containers on the media server     | `travingat-media-image`, `travingat-media-image-bulk`, `travingat-media-thumbnail`, `travingat-node-exporter`, `travingat-cadvisor` (`travingat-media-video` not started)                                                                                                                                                                                                          |
| Containers on the load-test server | `travingat-admin`, `travingat-grafana`, `travingat-prometheus`, `travingat-loki`, `travingat-uptime-kuma`, `travingat-node-exporter`, `travingat-test-db`, `travingat-test-redis` (CI)                                                                                                                                                                                             |
| Host services                      | Main: `cloudflared`, `wg-quick@wg0`, `travingat-edge-firewall`. Load-test: `cloudflared`, `wg-quick@wg0`, the six `actions.runner.*` runners (two per repo). Media: `wg-quick@wg0`                                                                                                                                                                                                              |
| Where photos are processed         | `MEDIA_SERVER` in main's `.env.prod` (and `~/.env.backend`): `remote` = media server only (live), `shared` = both servers                                                                                                                                                                                                                                                          |
| Cloudflare tunnels                 | Main's serves `api.` and `app.travingat.com`; the load-test server's serves `admin.` (`localhost:3000`), `grafana.` (`localhost:3030`) and `status.travingat.com` (`localhost:3002`)                                                                                                                                                                                               |
| Docker network                     | `travingat-net` (external; created by the deploy scripts)                                                                                                                                                                                                                                                                                                                          |
| Database volume                    | `postgres_data` (Docker named volume, usually `backend_postgres_data`)                                                                                                                                                                                                                                                                                                             |
| Backups in R2                      | bucket `travingat-db-backups`: `backups/hourly/db_backup_travingat_prod_<YYYYMMDD_HHMMSS>.dump` (24 h) and `backups/daily/travingat_prod_<YYYYMMDD>.dump` (30 days)                                                                                                                                                                                                                |
| Manual dumps                       | `~/backups/` on the server; `.dump` files are deleted after 30 days                                                                                                                                                                                                                                                                                                                |
| Health checks                      | `https://api.travingat.com/api/health`, `https://app.travingat.com/api/health`; admin from the load-test server: `curl http://127.0.0.1:3000/api/health` (the public URL is behind Cloudflare Access)                                                                                                                                                                              |
| Redeploy without a code change     | GitHub → repo → **Actions → Deploy … → Run workflow**: pick a release tag (`v…`) to redeploy production; on `main` it redeploys dev
| devportal                          | Vercel (not on the server)                                                                                                                                                                                                                                                                                                                                                         |
| Release to production              | Push to `main` deploys only the dev server. Then, per repo: `git tag v0.1.2 origin/main && git push origin v0.1.2` (next version number: `v0.1.x` for fixes, `v0.x` for features). Then add it to the [Production Changelog](/changelog) |
| Dev server                         | `dev.`, `dev-api.`, `dev-admin.travingat.com`; IP in the `DEV_SSH_HOST` secret, same SSH key. Stack in `/root/travingat/dev-stack` (compose project `travingat-dev`, containers end in `-dev`), secrets in `.env` and `env/*.env` there. Health: `https://dev-api.travingat.com/api/health`. See §1.15 |

---

## 1. Something is down

### 1.1 Start here: what is the browser showing?

```mermaid
flowchart TD
    S["Site not loading"] --> E{"What do you see?"}
    E -->|"Cloudflare 1033 or 502\non app. and api."| A["Main server, its tunnel\nor nginx-proxy is down\n→ 1.2"]
    E -->|"admin., grafana., status. down"| T["Load-test server\nor its tunnel\n→ 1.3"]
    E -->|"502 / 503 on one subdomain"| B["That app's container is down\n→ 1.3"]
    E -->|"Page loads, but data missing,\nerrors, or 500s"| C["Backend, database or Redis\n→ 1.4"]
    E -->|"Photos not optimising,\nthumbnails missing"| D["Media server workers\n→ 1.5, 1.14"]
    E -->|"devportal only"| V["Vercel\n→ 1.8"]
```

| Error                                      | Usually means                                                                                                      |
| :----------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| Cloudflare **1033**                        | The tunnel has no connection: that server is off, or its `cloudflared` service is stopped                          |
| Cloudflare **502** (Cloudflare's own page) | The tunnel is up but nothing answers behind it: on main, `nginx-proxy` is down; on load-test, that app's container |
| **502 / 503** from nginx                   | `nginx-proxy` is up, but the container for that hostname isn't running or isn't healthy                            |
| **500**                                    | The app is running but hit an error; check its logs                                                                |

### 1.2 Whole site down (1033 / 502 on app. and api.)

1. **Can you SSH in?**
   - **No:** open the Contabo control panel and check the VPS is running. If it's stuck, use the VNC console or **Restart**. After a reboot, Docker starts on boot and every container has `restart: unless-stopped` (`nginx-proxy`: `always`), so everything should come back on its own. Wait 2–3 minutes, then go to step 2.
   - **Yes:** continue.
2. **Check what's running:**
   ```bash
   docker ps -a --format 'table {{.Names}}\t{{.Status}}'
   ```
   If `nginx-proxy` isn't `Up`:
   ```bash
   docker start nginx-proxy && docker logs --tail 50 nginx-proxy
   ```
3. **Check disk and memory.** A full disk is the most common cause of everything stopping at once.
   ```bash
   df -h /
   free -m
   docker stats --no-stream
   ```
   If the disk is above 90%, free space (this never touches volumes or the database):
   ```bash
   docker system prune -af --volumes=false
   docker builder prune -af
   ls -lh ~/backups/          # delete dumps you no longer need; the rest go after 30 days (section 2)
   ```
4. **Bring the backend stack back:**
   ```bash
   cd /root/travingat/backend && docker compose -f docker-compose.prod.yml up -d
   ```
5. **The tunnel** (1033 with the server up): `systemctl status cloudflared`, then `systemctl restart cloudflared`. Its routes are in Cloudflare Zero Trust → Networks → Tunnels and must point at `http://127.0.0.1:80`. Don't open port 80 or add `A` records as a workaround: that bypasses the tunnel and the rate limits.

### 1.3 One app down (502 / 503 on one subdomain)

```bash
docker ps -a --filter name=travingat-landing      # or travingat-backend (main server)
docker logs --tail 100 travingat-landing
docker restart travingat-landing
```

Admin, Grafana and Uptime Kuma run on the **load-test server**: run the same commands there (`travingat-admin`, `travingat-grafana`, `travingat-uptime-kuma`), and check its tunnel with `systemctl status cloudflared`. Admin needs WireGuard to reach the API: `ping 10.8.0.1` and `curl http://10.8.0.1:8000/api/health` from that server.

If it keeps exiting, redeploy it: **Actions → Deploy → Run workflow** in that repo. Or on the server:

```bash
cd /root/travingat/travingat-landing
docker compose -f docker-compose.prod.yml up -d --build
```

### 1.4 Backend errors, or the API is down

```bash
docker logs --tail 200 travingat-backend
docker inspect --format '{{.State.Health.Status}}' travingat-backend travingat-db travingat-redis
```

| Log shows                                                | Fix                                                                                                                            |
| :------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| A migration error near `Applying …`                      | The new code's migration failed. Read the error. Roll back (§1.7) or fix forward; don't edit the database by hand              |
| `could not connect to server` / `travingat-db` unhealthy | `docker logs --tail 100 travingat-db`. Check the disk (§1.2 step 3), then `docker compose -f docker-compose.prod.yml up -d db` |
| `DB_PASSWORD must be set` / other missing env vars       | `.env.prod` is missing or incomplete: `cp ~/.env.backend /root/travingat/backend/.env.prod`, then redeploy                     |
| `Error … connecting to redis`                            | `docker start travingat-redis`, then restart the backend                                                                       |
| Repeated `500` on one endpoint                           | The traceback is in the logs and in Sentry                                                                                     |

Restart the API only:

```bash
docker restart travingat-backend
```

### 1.5 Photos not being optimised

1. **Look at the queue:** open the devportal **Media Engine** dashboard and check for stuck or failed jobs.
2. **Check the workers on the media server** (`ssh` to it; photo work runs there, not on main):
   ```bash
   docker ps --filter name=travingat-media --format 'table {{.Names}}\t{{.Status}}'
   docker logs --tail 100 travingat-media-image
   docker restart travingat-media-image travingat-media-image-bulk travingat-media-thumbnail
   ```
   If the containers are up but idle while jobs wait, check the link to main (§1.14).
3. **Stuck jobs:** jobs stuck in `PROCESSING` for over 30 minutes can be reconciled from the dashboard.
4. **Check Redis:**
   ```bash
   docker exec travingat-redis redis-cli ping    # expect PONG
   ```
   Redis needs a password (`REDIS_PASSWORD` in `.env.prod`); the container has it set for `redis-cli`, so the
   command above works as is. `NOAUTH` or `WRONGPASS` in the app logs means `REDIS_PASSWORD` changed without
   the other containers being recreated: run `bash scripts/deploy_production.sh`.

### 1.6 Backups not happening

Check that beat and the maintenance worker are running, then look for the hourly job:

```bash
docker logs --since 2h travingat-celery-maintenance 2>&1 | grep -i backup
```

Run a backup by hand (it uploads to R2 and prints the file path):

```bash
docker exec travingat-celery-maintenance python scripts/backup_to_r2.py
```

`Missing Cloudflare R2 credentials` means the `R2_*` variables are missing from `.env.prod`.

Each successful backup pings `BACKUP_HEARTBEAT_URL` (an Uptime Kuma push monitor), which alerts after 2 hours
without a ping. If that alert fires, start with the log command above. Backups use `BACKUP_R2_ACCESS_KEY_ID` /
`BACKUP_R2_SECRET_ACCESS_KEY` when set (a key that can only reach the backup bucket), else the app's `R2_*` key.
With `BACKUP_PRUNE=false` the job deletes nothing and the bucket's lifecycle rules expire old dumps.

### 1.7 A deploy broke something: roll back

The backend deploy (`scripts/deploy_production.sh`) checks for you first. It runs migrations and collectstatic in a
throwaway container while the old API keeps serving, then starts the new API and waits up to 3 minutes for its
healthcheck. If migrations fail, nothing was restarted. If the new API never turns healthy, the script puts the
previous image back (tag `travingat-backend:previous`), leaves the workers on the old image, and the GitHub
Action fails. Look for `Rolling the API back` in the job log. Migrations that already ran stay applied, which is
why migrations must be additive: add columns and tables in one release, drop them in a later one.

Preferred: on your machine, revert the bad commit and push. The normal deploy then runs.

```bash
git revert <bad-sha> && git push origin main      # goes to dev first
git tag v0.1.2 origin/main && git push origin v0.1.2   # then release it (next version number)
```

Or re-release the last good tag: Actions → Deploy Backend → Run workflow, choose that tag.

Emergency, on the server (the next release tag will overwrite this):

```bash
cd /root/travingat/backend
git log --oneline -5
git reset --hard <last-good-sha>
bash scripts/deploy_production.sh
```

If the bad release ran a **migration**, rolling the code back does not undo it. Either migrate back to the previous migration (`docker exec travingat-backend python manage.py migrate <app> <previous_migration>`), if that migration can be reversed, or restore the database (§2).

**A deploy that never started** (the GitHub Action failed): the backend runs `ruff check .`, `manage.py check` and `manage.py test` first (a failing test blocks the deploy), and landing and admin typecheck and build. Read the failed job's log. If it failed at SSH, check the `SSH_HOST` / `SSH_KEY` secrets.

### 1.8 devportal down

devportal is on Vercel. Check its deployment in the Vercel dashboard. If its pages load but show no data, the backend is down (§1.4), or the Vercel env vars `BACKEND_URL` / `DEVPORTAL_API_TOKEN` are wrong. If only the **Dev** side of the Media Engine switch is empty or says 503: the dev server is down (§1.15), or the Vercel env var `DEV_DEVPORTAL_API_TOKEN` is missing or no longer matches `DEVPORTAL_API_TOKEN` in the dev server's `env/backend.env`. Switch back to **Production** to carry on.

### 1.9 Profile edits don't appear on the site

Saving in admin calls the landing app's revalidation endpoint. Check:

```bash
docker logs --since 10m travingat-backend 2>&1 | grep -i revalidation
```

| Result       | Meaning                                                                 |
| :----------- | :---------------------------------------------------------------------- |
| `status 200` | Working                                                                 |
| `403`        | Cloudflare blocked the request                                          |
| `401`        | `REVALIDATION_SECRET` differs between the backend and landing env files |

Pages also refresh on their own within an hour. The refresh is a Celery task (`revalidate_landing_task`, on the
maintenance worker, 3 retries): `docker logs --since 30m travingat-celery-maintenance 2>&1 | grep -i revalidation`.

**A review email shows "failed" in admin:** press **Resend email** on the profile's card. To see why it failed:
`docker logs --since 1h travingat-celery-email 2>&1 | grep -i "review email"`. Retries already ran for about 15
minutes, so a repeat failure usually means SMTP itself is down (check other emails, e.g. sign-in codes).

### 1.10 Can't sign in to admin or devportal

Sign-in is a 6-digit code emailed to the admin's address (see [Admin Platform](/tech-docs/Admin-Platform)).

| Symptom                                | Check                                                                                                                                                                                                                                                                                         |
| :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No code arrives                        | The email must belong to an **active** admin account (other addresses get the same message but no email). Codes are sent by the `travingat-celery-email` worker: `docker logs --since 10m travingat-celery-email 2>&1 \| grep send_admin_login_code` (each send logs `succeeded` or an error) |
| "Too many attempts"                    | Rate limits per IP and per email; wait for the countdown                                                                                                                                                                                                                                      |
| Signed out unexpectedly                | Sessions end 7 days after sign-in (the Cloudflare PIN is asked every 24 hours), or when a super admin disables the account                                                                                                                                                                    |
| Every super admin locked out           | On the server: `docker exec travingat-backend python manage.py create_superadmin name@travingat.com`                                                                                                                                                                                          |
| "Sign-in is briefly unavailable" (503) | Redis is down, so the code limits can't be checked and verify refuses: see 1.4 and `docker ps \| grep redis`                                                                                                                                                                                  |

### 1.11 Users don't get sign-in codes or emails

All mail goes out from the `travingat-celery-email` worker through one Gmail account.

| Symptom                                                | Check                                                                                                                                                                                                                        |
| :----------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No emails at all                                       | `docker logs --since 30m travingat-celery-email 2>&1 \| grep -i -E "error\|retry"`. `Daily user sending limit exceeded` means Gmail's daily cap: nothing to do but wait for it to reset (the budget below should warn first) |
| Waitlist or "card is ready" emails missing, codes fine | The daily budget is at 90%: `docker logs --since 24h travingat-backend 2>&1 \| grep "Email budget"`. On Workspace Gmail raise `EMAIL_DAILY_BUDGET` to 2000 in `.env.prod`                                                    |
| One person gets no waitlist email                      | At most one per 2 minutes and 3 a day per address; the page still says it was sent                                                                                                                                           |
| "Too many wrong codes" for one person                  | 20 wrong codes in a day from one network locks that email there for an hour; it ends on its own                                                                                                                              |
| "Account removed. Please contact support."             | The account was deleted or disabled in admin (Users page)                                                                                                                                                                    |

### 1.12 People get "Too many requests" (429)

Every API endpoint has a limit (table in [Tech Stack](/tech-docs/Techstack)). Count the refusals by endpoint:
`docker logs --since 1h travingat-backend 2>&1 | grep '" 429' | grep -o '/api/[^ ?"]*' | sort | uniq -c | sort -rn | head`.

| Symptom                                              | Check                                                                                                                                                                   |
| :--------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Many 429s on one endpoint from many people           | The limit is too tight for real use: raise its rate in `DEFAULT_THROTTLE_RATES` (`core/settings.py`) and deploy                                                         |
| Everyone behind one landing page is limited together | Landing is not forwarding the visitor's address, so all its calls count as one: check the landing server's calls send `CF-Connecting-IP` (`src/lib/visitor-headers.ts`) |
| A photo upload refused with 413                      | The file is over 25 MB; the person must make it smaller                                                                                                                 |
| "too_much_content" on a profile save                 | Over 50 collections, 200 countries or 2,000 photos in all (more than 30 in one country or collection is trimmed, not refused)                                           |
| A new user can't upload more than a few photos       | Users not yet approved for Get Featured get 60 upload URLs a day (`upload_presign_unapproved`)                                                                          |

After a deploy that changes limits, watch `/api/auth/me` for a day: every page load calls it, so a wrong limit shows there first.

### 1.12a Someone is signed out sooner than expected, or a form says "couldn't check that this is a real browser"

- **Signed out:** sessions last 14 days from the last visit. A session also ends when the person signs out, an admin disables the account, or it goes unused for 14 days. Check it still exists: `docker exec -i travingat-db psql -U travingat_user -d travingat_prod -c "select started_at, last_seen_at from users_usersession s join users_user u on u.id = s.user_id where u.email = '<email>';"`. No row means sign in again.
- **Turnstile refused a sign-up or code request (400 `turnstile_failed`):** only possible with `TURNSTILE_ENFORCE=true`. See the outcomes: `docker logs --since 1h travingat-backend 2>&1 | grep 'turnstile outcome' | awk '{print $NF, $(NF-2)}' | sort | uniq -c`. Many `missing` means a form isn't sending tokens (often the Framer component: its `TURNSTILE_SITE_KEY` is empty). Remove `TURNSTILE_ENFORCE` from `.env.prod` and redeploy to stop refusing at once; the check keeps logging.
- **A page looks broken after a header change:** the CSP is report-only, so it can't block anything yet. Its reports: `docker logs --since 1d travingat-backend 2>&1 | grep csp_violation`. Each line names the directive and the blocked origin.

### 1.13 Profile photos show blank (the file is gone)

Check the stored address: `curl -sI <url>` answering 404 means the file is missing from R2. If the address ends in `.jpg`/`.png`/`.webp`, processing replaced it with an `.avif` of the same name: `docker exec travingat-backend python manage.py repair_replaced_originals` lists rows that can point at their `.avif`; add `--apply` to fix them. Rows where both files are gone can't be repaired (photo storage has no backup): the person has to upload those photos again.

### 1.14 Media server or WireGuard down

The public site keeps working: new photos show their uploaded original until they are processed, and their jobs wait in Redis on main.

```mermaid
flowchart TD
    S["Photos not processing"] --> P{"ssh to media works?"}
    P -->|No| C["Contabo panel: restart the media server.\nwg0 and Docker start on boot"]
    P -->|Yes| W{"ping 10.8.0.1\nfrom media?"}
    W -->|No| G["WireGuard: wg show,\nsystemctl restart wg-quick@wg0\non media, then on main"]
    W -->|Yes| K["Workers: docker ps,\ndocker logs travingat-media-image\n→ 1.5"]
    C --> L{"Back within the hour?"}
    G --> L
    L -->|No| R["Fall back to main:\nMEDIA_SERVER=shared, redeploy"]
    L -->|Yes| OK["Jobs waiting in Redis\nare processed on their own"]
```

- **WireGuard:** on each server, `wg show` should list both peers with a recent handshake. `systemctl restart wg-quick@wg0` restarts the link. Docker on main and media starts after `wg0`; if Postgres or Redis on main came up before the link did, `docker compose -f docker-compose.prod.yml up -d db redis` re-binds them (ports on `10.8.0.1`).
- **Fall back to main** if the media server can't come back soon: set `MEDIA_SERVER=shared` in `/root/travingat/backend/.env.prod` **and** `~/.env.backend` on main, then redeploy the backend (Actions → Deploy → Run workflow). Main's own `travingat-celery-image` and `travingat-celery-thumbnail` start and take the queue (about 50 photos a minute). Switch back to `remote` once the media server is healthy.
- **Admin also uses WireGuard:** if admin says it can't reach the API, run `curl http://10.8.0.1:8000/api/health` on the load-test server.

### 1.15 Dev server

Nothing public depends on it: production keeps working whatever happens here.

| Symptom                                       | Check                                                                                                                                                                                                       |
| :-------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev.` / `dev-api.` / `dev-admin.` give 1033 or 502 | On the dev server: `systemctl status cloudflared`, then `docker ps` (9 containers, all `-dev`). `cd /root/travingat/dev-stack && docker compose up -d` starts anything that stopped                       |
| The "Deploy … to dev" job fails at SSH        | The `DEV_SSH_HOST` / `DEV_SSH_KNOWN_HOSTS` secrets. If the server was reinstalled, its host key changed: `ssh-keyscan -t ed25519 <ip>`, check the fingerprint on the server itself, update the secret       |
| The job fails in `deploy-dev.sh`              | Read the job log; on the server `docker compose logs --tail 100 backend` (or `landing`, `admin`). The script waits up to 2 hours if another deploy or a test run is going                                      |
| "End-to-end tests" failed on a release        | The job log lists each failed test with its error. Screenshots and logs: `/root/travingat-e2e/runs/<newest>/` on the dev server. Fix and push again; to repeat a run, "Re-run failed jobs"                       |
| A screenshot test failed after a design change | New Linux reference images are needed: `backend/deploy/e2e/gate.sh` explains how. Look at them before committing                                                                                             |
| "Nightly browser tests" failed                | Something on dev is broken, or a test is out of date; dev keeps running. The job log lists each failed test. Fix it before the next release, whose tag runs the same tests. Run them again: Actions → Nightly browser tests → Run workflow |
| Dev has old code                              | `cat /root/travingat/dev-stack/src/<repo>/REVISION` shows the deployed commit. Redeploy: Actions → Deploy … → Run workflow on `main`, or by hand (`backend/deploy/dev/push-code.sh`, then `./deploy-dev.sh`) |
| Disk filling up                               | `docker system df`; `docker image prune -f` removes old builds                                                                                                                                              |

Dev's secrets live only on the server (`.env`, `env/backend.env`, `env/landing.env`, `env/admin.env`). `gen-env.sh` writes them only when they are missing, so it never overwrites hand-added values (Gmail, Sentry, R2 dev key). Its R2 key can reach only `travingat-dev` and `travingat-dev-db-backups`: keep it that way, and never put other production keys on dev.

---

## 2. Restore the database from a backup

```mermaid
flowchart LR
    P["1. Pick the backup"] --> G["2. Get the file\non the server"]
    G --> T["3. Test-restore into\na scratch database"]
    T --> F["4. Stop the app,\nsafety dump"]
    F --> R["5. Restore into\ntravingat_prod"]
    R --> U["6. Start the app,\nverify"]
```

**Restoring replaces the live data** with the backup's. Anything written after the backup was taken is lost, so only do this when it's worth it.

### Step 1: Pick the backup

- **A manual dump** in `~/backups/` (for example the one taken before a risky deploy).
- **An R2 backup:** list the most recent ones:
  ```bash
  docker exec -i travingat-backend python - <<'EOF'
  import os, boto3
  s3 = boto3.client("s3", region_name="auto",
      endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
      aws_access_key_id=os.getenv("BACKUP_R2_ACCESS_KEY_ID") or os.environ["R2_ACCESS_KEY_ID"],
      aws_secret_access_key=os.getenv("BACKUP_R2_SECRET_ACCESS_KEY") or os.environ["R2_SECRET_ACCESS_KEY"])
  bucket = os.getenv("R2_BACKUP_BUCKET", "travingat-db-backups")
  for prefix in ("backups/hourly/", "backups/daily/"):
      objs = s3.list_objects_v2(Bucket=bucket, Prefix=prefix).get("Contents", [])
      for o in sorted(objs, key=lambda o: o["LastModified"])[-8:]:
          print(o["LastModified"], round(o["Size"] / 1e6, 1), "MB", o["Key"])
  EOF
  ```

### Step 2: Get the file onto the server

For an R2 backup, set `KEY` to the key you picked:

```bash
KEY="backups/hourly/db_backup_travingat_prod_20261109_080000.dump"
docker exec -i -e KEY="$KEY" travingat-backend python - <<'EOF'
import os, boto3
s3 = boto3.client("s3", region_name="auto",
    endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
    aws_access_key_id=os.getenv("BACKUP_R2_ACCESS_KEY_ID") or os.environ["R2_ACCESS_KEY_ID"],
    aws_secret_access_key=os.getenv("BACKUP_R2_SECRET_ACCESS_KEY") or os.environ["R2_SECRET_ACCESS_KEY"])
s3.download_file(os.getenv("R2_BACKUP_BUCKET", "travingat-db-backups"), os.environ["KEY"], "/tmp/restore.dump")
print("downloaded", os.path.getsize("/tmp/restore.dump"), "bytes")
EOF
docker cp travingat-backend:/tmp/restore.dump ~/backups/restore.dump
```

Check that the file is a valid dump (this should list tables, with no error):

```bash
docker exec -i travingat-db pg_restore --list < ~/backups/restore.dump | head
```

### Step 3: Test-restore into a scratch database (recommended)

This proves the backup is good without touching production:

```bash
docker exec travingat-db createdb -U travingat_user restore_check
docker exec -i travingat-db pg_restore -U travingat_user -d restore_check --no-owner < ~/backups/restore.dump
docker exec travingat-db psql -U travingat_user -d restore_check -c "select count(*) from users_user; select count(*) from profiles_featuredprofile;"
```

If you only needed to recover a few rows, copy them from `restore_check` and stop here. Drop the scratch database when you're done:

```bash
docker exec travingat-db dropdb -U travingat_user restore_check
```

### Step 4: Stop everything that writes, and take a safety dump

The media server's workers write to this database too: stop them first.

```bash
# on the media server
docker stop travingat-media-image travingat-media-image-bulk travingat-media-thumbnail

# on main
docker stop travingat-backend travingat-celery-image travingat-celery-thumbnail travingat-celery-maintenance travingat-celery-email travingat-celery-beat
docker exec travingat-db pg_dump -U travingat_user -Fc travingat_prod > ~/backups/before-restore-$(date +%F_%H%M).dump
```

The site shows 502s from this point until step 6.

### Step 5: Restore into production

```bash
docker exec -i travingat-db pg_restore -U travingat_user -d travingat_prod --clean --if-exists --no-owner < ~/backups/restore.dump
```

`--clean --if-exists` drops each object before recreating it. Warnings about objects that don't exist are normal; errors that stop the restore are not.

### Step 6: Start the app and verify

```bash
cd /root/travingat/backend && bash scripts/deploy_production.sh   # migrates, starts the API, then the workers
curl -s https://api.travingat.com/api/health
```

Then start the photo workers on the media server again:

```bash
docker start travingat-media-image travingat-media-image-bulk travingat-media-thumbnail
```

Then check the photos: compare against a census you recorded earlier, if you have one.

```bash
docker cp ~/backups/census_baseline.json travingat-backend:/tmp/
docker exec travingat-backend python manage.py profile_image_census --compare /tmp/census_baseline.json
```

Finally, open a few profiles and an Explorer Card on the site.

> **Older backups and code:** if the backup predates a migration, starting the current code re-runs the newer migrations on it, which is normal. If the backup is _newer_ than the code (after a rollback), deploy the matching code first.

---

### Monthly restore drill

A backup you have never restored is a guess. Once a month, on your own machine:

1. Download the latest daily dump (`backups/daily/`) with the Step 1 and 2 snippets, then `scp` it from the
   server to your machine.
2. Restore it into a throwaway Postgres 18:
   ```bash
   docker run -d --name restore-drill -e POSTGRES_PASSWORD=drill -p 55433:5432 postgres:18-alpine
   sleep 5
   docker exec -i restore-drill pg_restore -U postgres -d postgres --no-owner < restore.dump
   ```
3. Compare it with production. Open a tunnel to the production database (its port is bound to the server's
   `127.0.0.1`), then run the parity script from the backend repo. It prints table, row-count and sequence
   differences; a few rows written since the dump are expected, missing tables are not:
   ```bash
   ssh -i ~/travingat-vps/travingat-server -N -L 55434:127.0.0.1:5432 root@<server-ip> &
   python scripts/verify_db_parity.py \
     --source-url "postgres://travingat_user:<DB_PASSWORD>@127.0.0.1:55434/travingat_prod" \
     --target-url "postgres://postgres:drill@127.0.0.1:55433/postgres"
   ```
4. Note the date and the dump's size in the incident log, then `docker rm -f restore-drill`.

### Manual dumps are deleted after 30 days

The privacy policy draft promises that backups are kept for up to 30 days. R2 expires its own copies; for the ones made by hand, main runs `travingat-prune-manual-dumps.timer` every day at 04:45 server time (9:15 AM IST, or 8:15 AM during European summer time). It deletes `.dump` files in `/root/backups` (and one folder level below) that are 30 days old, and nothing else. To keep a dump longer, store it outside that folder, and remember that the promise covers it too.

```bash
travingat-prune-manual-dumps --dry-run          # what would be deleted now
systemctl list-timers travingat-prune-manual-dumps.timer   # when it runs next
journalctl -u travingat-prune-manual-dumps -n 20           # what it deleted
```

The job lives only on the server, not in a repo, so **a new server needs it set up again**. While the old server is reachable, copy it from there, on the new server:

```bash
scp root@<old-ip>:/usr/local/sbin/travingat-prune-manual-dumps /usr/local/sbin/
scp root@<old-ip>:'/etc/systemd/system/travingat-prune-manual-dumps.*' /etc/systemd/system/
chmod 755 /usr/local/sbin/travingat-prune-manual-dumps
systemctl daemon-reload && systemctl enable --now travingat-prune-manual-dumps.timer
```

If the old server is gone, create the three files first, then run the last two commands above:

```bash
cat > /usr/local/sbin/travingat-prune-manual-dumps <<'EOF'
#!/bin/bash
# Deletes manual database copies (*.dump) in /root/backups once they are 30 days old,
# because the privacy policy promises backups are kept for up to 30 days. Nothing else in
# the folder is touched. The automatic backups are in Cloudflare R2, not here.
# Run daily by travingat-prune-manual-dumps.timer. To see what would go:  --dry-run
# Log:  journalctl -u travingat-prune-manual-dumps
set -euo pipefail
DIR="${BACKUP_DIR:-/root/backups}"
MINUTES=$((30 * 24 * 60))
[ -d "$DIR" ] || { echo "No folder $DIR; nothing to do"; exit 0; }
action=(-print -delete); word="Deleted"
if [ "${1:-}" = "--dry-run" ]; then action=(-print); word="Would delete"; fi
gone=$(find "$DIR" -xdev -maxdepth 2 -type f -name '*.dump' -mmin "+$MINUTES" "${action[@]}")
[ -z "$gone" ] && echo "$word nothing in $DIR" || echo "$gone" | sed "s/^/$word /"
EOF
cat > /etc/systemd/system/travingat-prune-manual-dumps.service <<'EOF'
[Unit]
Description=Delete manual database copies in /root/backups that are 30 days old

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/travingat-prune-manual-dumps
EOF
cat > /etc/systemd/system/travingat-prune-manual-dumps.timer <<'EOF'
[Unit]
Description=Daily cleanup of manual database copies

[Timer]
OnCalendar=*-*-* 04:45:00
Persistent=true

[Install]
WantedBy=timers.target
EOF
```

---

## 3. Move to another server

### 3.1 Whole stack to a new server

> Since 2026-12-17 this moves the **main** server only. Admin and monitoring live on the load-test server: skip their lines below (clone, env, start). The new main also needs, before step 5: WireGuard as `10.8.0.1` (copy `/etc/wireguard/` from the old main, then update the `Endpoint` in the media and load-test servers' `wg0.conf` and their `ufw` rules for UDP 51820), the Docker-after-`wg0` drop-in (`backend/scripts/setup_wireguard.sh` writes it), `travingat-edge-firewall` (travingat-loadtest repo, `server/firewall/`), and afterwards the exporters and Promtail. Stop the media workers during the window (step 3), since they write to the database.

```mermaid
flowchart TD
    A["1. Set up new server"] --> B["2. Copy env files"]
    B --> C["3. Maintenance window:\nstop writes on old, final dump"]
    C --> D["4. Restore dump on new"]
    D --> E["5. Start all services on new"]
    E --> F["6. Test on the new server\n(127.0.0.1)"]
    F --> G["7. Move the Cloudflare tunnel,\ncheck WireGuard"]
    G --> H["8. Update GitHub secrets"]
    H --> I["9. Watch, then retire old server"]
```

**1. Set up the new server** (Ubuntu):

```bash
apt update && apt upgrade -y && apt install -y curl git ufw
curl -fsSL https://get.docker.com | sh && systemctl enable --now docker
# no web ports: traffic arrives through the Cloudflare tunnel (step 7)
mkdir -p /root/travingat /root/backups && cd /root/travingat
git clone https://github.com/ss-travingat/travingat-backend.git backend
git clone https://github.com/ss-travingat/travingat-landing.git travingat-landing
git clone https://github.com/ss-travingat/travingat-admin.git travingat-admin
docker network create travingat-net
```

Add the GitHub Actions deploy public key to `/root/.ssh/authorized_keys`, or generate a new pair and update the `SSH_KEY` secret in step 8.

**2. Copy the env files** from the old server. Run this from the new server, or go through your own machine:

```bash
scp root@<old-ip>:'/root/.env.backend /root/.env.landing /root/.env.admin' /root/
cp /root/.env.backend  /root/travingat/backend/.env.prod
cp /root/.env.landing  /root/travingat/travingat-landing/.env.prod
cp /root/.env.admin    /root/travingat/travingat-admin/.env.prod
```

These files hold every secret: database password, Redis password, R2 keys, email, `REVALIDATION_SECRET`, `METRICS_TOKEN`. Never commit them.

**3. Maintenance window: final dump on the old server.**

```bash
# on the media server
docker stop travingat-media-image travingat-media-image-bulk travingat-media-thumbnail
# on the OLD server
docker stop travingat-backend travingat-celery-image travingat-celery-thumbnail travingat-celery-maintenance travingat-celery-email travingat-celery-beat
docker exec travingat-db pg_dump -U travingat_user -Fc travingat_prod > ~/backups/final-move.dump && ls -lh ~/backups/final-move.dump
```

Then copy it to the new server:

```bash
scp root@<old-ip>:~/backups/final-move.dump /root/backups/
```

From here until the DNS switch, the site is down. Keep the window short: test the steps on a recent dump beforehand.

**4. Restore on the new server.** Start only the database first:

```bash
cd /root/travingat/backend && cp .env.prod .env
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d db redis
until docker exec travingat-db pg_isready -U travingat_user -d travingat_prod; do sleep 2; done
docker exec -i travingat-db pg_restore -U travingat_user -d travingat_prod --no-owner < /root/backups/final-move.dump
```

**5. Start everything on the new server:**

```bash
cd /root/travingat/backend            && bash scripts/deploy_production.sh
cd /root/travingat/travingat-landing  && docker compose -f docker-compose.prod.yml up -d --build
cd /root/travingat/travingat-admin    && docker compose -f docker-compose.prod.yml up -d --build
docker ps --format 'table {{.Names}}\t{{.Status}}'
```

**6. Test the new server before switching the tunnel.** nginx-proxy listens on loopback only and routes by hostname, so test from the new server itself:

```bash
curl -s -H "Host: api.travingat.com"   http://127.0.0.1/api/health
curl -s -o /dev/null -w "%{http_code}\n" -H "Host: app.travingat.com"   http://127.0.0.1/mayaroams
docker exec travingat-backend python manage.py profile_image_census --out /tmp/census_new.json
```

The census should show the same profile and image counts as on the old server.

**7. Switch the tunnel.** Stop `cloudflared` on the old server (`systemctl disable --now cloudflared`), then install it on the new one with the same tunnel token (`cloudflared service install <token>`, token from Cloudflare Zero Trust → Networks → Tunnels, or `/etc/cloudflared/token` on the old server). `api.` and `app.` follow the tunnel, so no DNS records change, and SSL needs nothing on the server. Then start the media workers again and check `ping 10.8.0.1` from the media and load-test servers.

**8. Update GitHub.** In the `ss-travingat` org secrets, set `SSH_HOST` to the new IP, and update `SSH_KEY` / `SSH_PORT` if they changed. Then run each repo's Deploy workflow once to confirm CI reaches the new server.

**9. Watch, then retire the old server.**

- Watch `docker logs -f travingat-backend` and the [Media Engine](/tech-docs/Media-Engine) dashboard.
- Check that the next hourly backup appears in R2.
- Set up the daily cleanup of manual dumps (section 2, "Manual dumps are deleted after 30 days").
- Keep the old server **stopped but not deleted** for a few days. Don't restart its backend: it would write to its own, now stale, database.

### 3.2 Move a single service

All three server apps share one Docker network and one `nginx-proxy`, so moving one away changes how it is reached.

| Moving                                                 | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :----------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Landing or admin only**                              | Run its repo on the new server with its own `nginx-proxy` and `travingat-net` (run the backend's `nginx-proxy` service, or `nginxproxy/nginx-proxy` alone). In its `.env.prod`, change any `BACKEND_URL` / API URL from `http://travingat-backend:8000` (internal) to `https://api.travingat.com`. Run `cloudflared` on the new server and move its hostname (`app` or `admin`) to that tunnel, routed to `http://127.0.0.1:<port>`; no A records. In that repo's GitHub settings, add a **repository** secret `SSH_HOST` with the new IP; it overrides the org-wide one for that repo only. |
| **Backend only**                                       | Move the backend stack (backend, db, redis, workers, beat, nginx-proxy) together, using §3.1 steps 1–6 for the backend repo. Point `api` at the new IP. Landing and admin on the old server must then use `https://api.travingat.com` instead of the internal hostname, and the old server keeps its own `nginx-proxy` for them.                                                                                                                                                                                                                                                             |
| **Database only** (for example, to a managed Postgres) | Restore the final dump into the new database (§3.1 steps 3–4). In the backend's `.env.prod`, set `DATABASE_URL=postgres://…`, which takes precedence over the `DB_*` variables. Redeploy. The local `db` container can stay stopped. Check that the hourly backup still works, since it connects with `DB_HOST` / `DB_PORT` / `DB_USER`.                                                                                                                                                                                                                                                     |
| **devportal**                                          | It's on Vercel. To move it, deploy the repo elsewhere with the same env vars (`BACKEND_URL`, `DEVPORTAL_API_TOKEN`) and point the `devportal` DNS record there.                                                                                                                                                                                                                                                                                                                                                                                                                              |

To compare two databases after a move (table list, row counts per table, sequences), run the parity script. Each server's database listens only on `127.0.0.1:5432`, so reach the other one through an SSH tunnel first, for example `ssh -N -L 15432:127.0.0.1:5432 root@<old-ip>`. Then:

```bash
docker exec travingat-backend python scripts/verify_db_parity.py \
  --source-url "postgres://travingat_user:<pw>@<old-host>:5432/travingat_prod" \
  --target-url "postgres://travingat_user:<pw>@<new-host>:5432/travingat_prod"
```

---

## 4. After any incident

- Write down what happened, how it was found and what fixed it, and link it here if it's likely to happen again.
- If data was restored, tell the team what time the data was restored to.
- Delete scratch databases. Old manual dumps are deleted by themselves after 30 days.

## 5. Add a release to the changelog

The [Changelog](/changelog) has one file per version in `src/docs/changelog/` in the devportal repo. The index, tabs, filters and pages are built from those files, so adding a file is all it takes.

1. Release first: tag each repo that changed with the next version (`v0.1.x` for fixes, `v0.x` for new features), backend first when landing or admin need its new API.
2. Copy `unreleased.md` to `<version>.md` and fill in the block at the top: `version`, `released` (`"2026-12-24 01:55"`, IST), a one-line `summary`, and the released commit for `backend`, `landing` and `admin` (`""` for a repo that didn't change). Keep the quotes.
3. Empty `unreleased.md` down to its `version: Unreleased` block.
4. Put each change under `## New`, `## Changed`, `## Fixed`, `## Data changes on production` or `## Behind the scenes`, as a `### Title` with a `Tags:` line below it, then the text:

   ```markdown
   ## Fixed

   ### Admin error messages are readable

   Tags: Admin, Error messages

   What changed, for someone using Travingat.
   ```

5. Reuse the tags already in the changelog's Feature filter where one fits. A new tag shows up there by itself.
6. End with `## Commits`, a table of repo, commit and change: `git log --oneline <previous tag>..<new tag>` in each repo.

Write each entry for someone using Travingat ("the field is locked and shows the date"), not as a commit message. Keep the technical detail in the commits table.

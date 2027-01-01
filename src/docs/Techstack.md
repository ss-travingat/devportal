---
title: Architecture — Production Infrastructure
description: How Travingat runs in production — services and domains, the Contabo host and its containers, the database and backups, storage buckets, background jobs, and security settings.
category: Architecture
author: Travingat Engineering
updatedAt: 2027-01-01
---

# Architecture — Production Infrastructure

Travingat runs on three Contabo servers with Docker, behind Cloudflare, joined by a private WireGuard network. **Main** hosts the public app (Django backend, the landing web app, PostgreSQL, Redis and the non-photo Celery workers), the **media server** runs the Media Engine's photo workers, and the **load-test server** runs admin, monitoring and CI. The developer portal is hosted on Vercel.

This page covers the services, data, jobs and security settings. For the servers themselves (Cloudflare tunnels and Access, WireGuard, firewalls, ports, monitoring, deploy flow and failure modes) see **[Servers & Network](/tech-docs/Servers-and-Network)**.

---

## 1. System overview

```mermaid
flowchart LR
    User["Browsers"] -->|HTTPS| CF["Cloudflare\nDNS, SSL, DDoS filter,\nAccess, Worker"]
    Team["Travingat team"] -->|HTTPS| CF
    CF --> Framer["travingat.com\nFramer"]
    CF -->|"Access PIN"| Vercel["Vercel\ndevportal"]

    subgraph Main["Main server · 10.8.0.1"]
        Nginx["nginx-proxy"] --> Landing["landing x3\napp."]
        Nginx --> Backend["backend\napi."]
        Landing --> Backend
        Backend --> DB[("Postgres 18")]
        Backend --> Redis[("Redis 7")]
        Redis --> Workers["Celery maintenance,\nemail, beat"]
    end

    subgraph Media["Media server · 10.8.0.2"]
        MediaWorkers["Celery photo workers"]
    end

    subgraph Tools["Load-test server · 10.8.0.3"]
        Admin["admin"]
        Mon["monitoring, CI"]
    end

    CF -->|"tunnel"| Nginx
    CF -->|"tunnel"| Tools
    Vercel -->|"api."| CF
    MediaWorkers <-->|"WireGuard"| Redis
    MediaWorkers <-->|"WireGuard"| DB
    Admin -->|"WireGuard"| Backend
    Backend --> R2[("R2 travingat\ncdn.travingat.com")]
    MediaWorkers --> R2
    Workers -->|"hourly pg_dump"| R2B[("R2 db-backups")]
```

`travingat.com` itself is the Framer marketing site. A Cloudflare Worker sends Framer's own routes to Framer and redirects any other path (a username) to `app.travingat.com/<username>`.

---

## 2. Services and repositories

| Repository          | Serves                    | Hosted on                                          | Stack                                                          | Responsibilities                                                                      |
| :------------------ | :------------------------ | :------------------------------------------------- | :------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| `travingat-landing` | `app.travingat.com`       | Main server                                        | Next.js 16.4, React 19.2, TypeScript 5.9, Tailwind 4           | Public creator profiles, Explorer Cards, Get Featured application and profile builder |
| `travingat-admin`   | `admin.travingat.com`     | Load-test server                                   | Next.js 16.4, React 19.2, TypeScript 5.9, Tailwind 4           | Profile review, Get Featured approvals, profile editor, waitlist, users, recycle bin  |
| `devportal`         | `devportal.travingat.com` | Vercel                                             | Next.js 16.4, React 19.3, Tailwind 4, Mermaid 12               | Media Engine dashboards, service-cost tracking, these docs                            |
| `backend`           | `api.travingat.com`       | Main server (photo processing on the media server) | Python 3.11, Django 5.2.20, DRF 3.18, gunicorn 23 + Uvicorn workers, Channels 4.3 | All APIs and business rules, WebSockets, Celery jobs, media processing, backups       |

**Deploys.** A push to `main` runs the checks and deploys that app to the **dev server** (dev.travingat.com, dev-api., dev-admin.; its own database, Redis and secrets). **Production gets only release tags**: `git tag v0.1.2 origin/main && git push origin v0.1.2`, per repo, with the next version number (see the [Production Changelog](/changelog)); a tag whose commit is not on `main` is refused. For production:

- **Backend:** GitHub Actions (on the runners on the load-test server) runs `ruff`, `manage.py check` and the Django test suite (against a throwaway Postgres service), then SSHes to main, resets to the tagged commit and runs `scripts/deploy_production.sh`: migrations run once in a throwaway `backend-release` container, the new API must turn healthy or it is rolled back to `travingat-backend:previous`, and only then are the workers restarted. A second job, `deploy-media`, then copies the same commit to the media server with rsync and runs `scripts/deploy_media.sh` (only when the repo variable `MEDIA_SERVER_ENABLED=true`).
- **Landing:** GitHub Actions typechecks and builds, then deploys to the main server.
- **Admin:** GitHub Actions typechecks and builds, then copies the commit to the load-test server with rsync (that server has no GitHub access) and rebuilds the container there.
- **Devportal:** Vercel builds and deploys it from GitHub.

---

## 3. Servers and containers

Three servers since 2026-12-17, joined by a WireGuard full mesh (main `10.8.0.1`, media `10.8.0.2`, load-test `10.8.0.3`). Main keeps only the public app; internal tools moved off it. Diagrams of each server, the network and the firewalls are in [Servers & Network](/tech-docs/Servers-and-Network).

**Main server** (the public app):

| Container                                                         | Role                                                                                                                                                                                                             | Resource limit                        |
| :---------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------ |
| `travingat-backend`                                               | Django API (gunicorn, 6 Uvicorn workers, port 8000); also published on `10.8.0.1:8000` for the load-test server                                                                                                  | none set                              |
| `travingat-db`                                                    | PostgreSQL 18 Alpine, volume `postgres_data`; also on `10.8.0.1:5432` for the media server                                                                                                                       | 3 CPU, 4096 MB; first in line for CPU |
| `travingat-redis`                                                 | Redis 7: Celery broker, Channels layer, cache. Password, AOF on volume `redis_data`, `maxmemory 1gb` with `noeviction` (writes fail when full, nothing is dropped); also on `10.8.0.1:6379` for the media server | none set; first in line for CPU       |
| `travingat-celery-maintenance`                                    | Worker for the `maintenance` queue, 2 processes                                                                                                                                                                  | 1 CPU; last in line for CPU           |
| `travingat-celery-email`                                          | Worker for the `email` queue (sign-in codes), 2 processes                                                                                                                                                        | 0.5 CPU, 512 MB                       |
| `travingat-celery-beat`                                           | Schedules the periodic jobs                                                                                                                                                                                      | none set; last in line for CPU        |
| `nginx-proxy`                                                     | Routes `api.` and `app.travingat.com` to containers by `VIRTUAL_HOST`; reached only through the Cloudflare tunnel                                                                                                | none set                              |
| `travingat-landing`, `travingat-landing-2`, `travingat-landing-3` | Next.js landing (port 3000), three copies                                                                                                                                                                        | 1.5 CPU, 1536 MB each                 |
| exporters, `travingat-promtail`                                   | node, cAdvisor, Postgres and Redis exporters on `10.8.0.1` (scraped from the load-test server); Promtail ships every container's logs to Loki there                                                              | small                                 |
| `travingat-celery-image`, `travingat-celery-thumbnail`            | Photo workers, kept in the compose file but run at **0** copies (`MEDIA_SERVER=remote`); `MEDIA_SERVER=shared` brings them back if the media server is lost                                                      | 3 CPU, 5 GB / 1 CPU, 1.5 GB           |
| on the host                                                       | `cloudflared` (tunnel), `wg-quick@wg0`, `travingat-edge-firewall`                                                                                                                                                |                                       |

**Media server** (8 vCPU, 24 GB; `docker-compose.media.yml`, deployed by `scripts/deploy_media.sh`), reaching Postgres and Redis over WireGuard. Every worker is pinned to cores 1–7, leaving core 0 to the system:

| Container                                       | Role                                                                       | Resource limit |
| :---------------------------------------------- | :------------------------------------------------------------------------- | :------------- |
| `travingat-media-image`                         | `images` queue (new uploads), 28 processes                                 | 7 CPU, 17 GB   |
| `travingat-media-image-bulk`                    | `images-bulk` queue (scans and "retry all"), 4 processes, low CPU priority | 1 CPU, 3 GB    |
| `travingat-media-thumbnail`                     | `thumbnails` queue, 2 processes                                            | 1 CPU, 1 GB    |
| `travingat-media-video`                         | `videos` queue; defined but **not started** (profile `video`)              | 2 CPU, 4 GB    |
| `travingat-node-exporter`, `travingat-cadvisor` | Metrics on `10.8.0.2`                                                      | small          |

**Load-test server** (internal tools; renewed 2026-12-17):

| Container                                                                              | Role                                                                                                                                                                |
| :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `travingat-admin`                                                                      | Admin dashboard on `127.0.0.1:3000`, calling the API at `http://10.8.0.1:8000`                                                                                      |
| `travingat-grafana`, `travingat-prometheus`, `travingat-loki`, `travingat-uptime-kuma` | Monitoring (`backend/monitoring/docker-compose.tools.yml`), Grafana on `127.0.0.1:3030`, Kuma on `127.0.0.1:3002`, Loki also on `10.8.0.3:3100` for main's Promtail |
| `travingat-node-exporter`                                                              | This server's CPU and memory (Prometheus job `node-tools`)                                                                                                          |
| `travingat-test-db`, `travingat-test-redis`                                            | Throwaway Postgres and Redis for CI test runs                                                                                                                       |
| GitHub Actions runners                                                                 | CI for all repos (label `travingat-ci`, systemd services, not containers), and the load generator during load tests                                                 |

Its own `cloudflared` tunnel serves `admin.`, `grafana.` and `status.travingat.com`. Main's firewall (`travingat-edge-firewall`, chain `TRAVINGAT-TOOLS`) lets this server open only the API and exporter ports on main, never Postgres, Redis or SSH, because it also runs CI jobs.

**Dev server** (since 2026-12-22; 6 vCPU, 11 GB; not on WireGuard). A small copy of the whole app for testing, compose project `travingat-dev` in `/root/travingat/dev-stack`, built from `backend/deploy/dev/compose.yml`. Every push to `main` deploys there; production gets only release tags.

| Container                                                  | Role                                                                                       | Resource limit |
| :--------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------- |
| `travingat-backend-dev`                                    | Django API at `dev-api.travingat.com` (gunicorn, 2 workers)                                | 2 CPU, 1.5 GB  |
| `travingat-landing-dev`, `travingat-admin-dev`             | `dev.travingat.com` and `dev-admin.travingat.com`                                          | 1.5 CPU, 1.5 GB / 1 CPU, 1 GB |
| `travingat-worker-media-dev`                               | `images`, `images-bulk`, `thumbnails` and `videos` queues, 2 processes                     | 1.5 CPU, 2 GB  |
| `travingat-worker-general-dev`, `travingat-beat-dev`       | `maintenance` and `email` queues, 2 processes; the schedule                                | 1 CPU, 1 GB / 0.25 CPU, 256 MB |
| `travingat-db-dev`, `travingat-redis-dev`                  | Its own Postgres 18 (`travingat_dev`) and Redis (`maxmemory 256mb`, `noeviction`)          | 2 CPU, 2 GB / 512 MB |
| `nginx-proxy-dev`                                          | Routes the three dev hostnames, on `127.0.0.1:80` for its own Cloudflare tunnel            | none set       |

Dev uses its own R2 buckets (`travingat-dev`, `travingat-dev-db-backups`) through a key that can reach nothing else. It shares two things with production on purpose: the Gmail account for email (capped at 100 a day) and the Sentry project (events tagged `environment=dev`). Details: [Servers & Network](/tech-docs/Servers-and-Network#12-dev-server).

No `videos` worker is running in production. That is fine while video upload is disabled in the product, but `travingat-media-video` must be started on the media server before video is switched on.

---

## 4. Database and backups

- **Engine:** PostgreSQL 18 (`postgres:18-alpine`), database `travingat_prod`, on main. Reachable on the Docker network, on main's loopback, and on `10.8.0.1:5432` for the media server's workers only; never from the internet.
- **Connections:** the API uses psycopg's connection pool (`DB_POOL_MAX_SIZE=10` per API process, 6 processes; `CONN_MAX_AGE` is 0 with the pool). The workers use plain connections. `max_connections` is 150, which leaves room for the media server's 34 worker slots. Queries are wrapped by `django_prometheus` for metrics.
- **Schema:** see [Data Model](/tech-docs/Data-Model) for users, profiles and cards, and [Media Engine](/tech-docs/Media-Engine) for media tables.

```mermaid
flowchart LR
    Beat["Celery beat\n(every hour)"] --> Task["backup_db_to_r2_task\npg_dump -Fc"]
    Task --> DB[("PostgreSQL")]
    Task --> Hourly["R2: hourly snapshots\nkept 24 hours"]
    Hourly --> Daily["one snapshot per day\nkept 30 days"]
```

- **Hourly backup:** `core.celery.backup_db_to_r2_task` runs `pg_dump -Fc` and uploads it to the `travingat-db-backups` R2 bucket. It retries 3 times on failure.
- **Retention:** hourly snapshots are kept for 24 hours, and one snapshot per day is promoted and kept for 30 days.
- **Not encrypted:** the files are plain `pg_dump` archives, protected by the bucket being private. Restoring one is covered in the [Runbook](/tech-docs/Runbook).
- **Before risky changes:** take a manual dump on the main server as well:
  ```bash
  docker exec travingat-db pg_dump -U travingat_user -Fc travingat_prod > ~/backups/<name>.dump
  ```

---

## 5. Storage buckets

| Bucket                 | Contents                                                                                               | Access                                                                                      |
| :--------------------- | :----------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| `travingat`            | All production photos: avatars, covers, country and collection photos, card photos, optimised variants | Public through `cdn.travingat.com`                                                          |
| `travingat-assets`     | Pictures uploaded in devportal's Asset uploads                                                         | Kept permanently; the 5-minute cleanup only purges legacy uploads that still have an expiry |
| `travingat-db-backups` | Database snapshots                                                                                     | Private                                                                                     |

Browsers upload straight to R2 with presigned URLs, so files never pass through the web servers. See [Media Engine](/tech-docs/Media-Engine) for what happens next.

---

## 6. Scheduled jobs

| Job                                | Schedule        | Purpose                                                                                                  |
| :--------------------------------- | :-------------- | :------------------------------------------------------------------------------------------------------- |
| `cleanup_raw_media_task`           | hourly          | Deletes raw uploads older than 24 hours once processed                                                   |
| `backup_db_to_r2_task`             | hourly          | Database backup (above)                                                                                  |
| `scan_unoptimized_media_task`      | every 2 hours   | Finds profile and card photos not yet optimised and queues them                                          |
| `scan_missing_thumbnails_task`     | nightly, 04:00  | Queues 720p thumbnails that are missing                                                                  |
| `devportal.reconcile_user_storage` | nightly, 03:00  | Checks per-user storage counters against R2 (dry run)                                                    |
| `devportal.cleanup_expired_images` | every 5 minutes | Purges old asset uploads past their expiry                                                               |
| `scan_orphans_task`                | nightly, 05:00  | Scans R2 for unreferenced files and caches the result for Storage cleanup (report only, deletes nothing) |
| `purge_recycle_bin_task`           | nightly, 02:00  | Permanently deletes users (with their public photos), profiles and waitlist entries in the recycle bin for more than 30 days |
| `send_deletion_warnings_task`      | nightly, 02:00  | Queues the 7-day and 24-hour emails to members who asked us to delete their account                      |
| `purge_stale_sessions_task`        | nightly, 02:30  | Deletes creator sign-in sessions unused for 14 days (they no longer sign anyone in anyway)               |
| `devportal.advance_billing_dates`  | hourly          | Moves passed billing dates of auto-renewing services (Service Payments) to their next cycle              |
| `devportal.send_renewal_reminders` | daily, 03:40    | Emails renewal reminders 7 days and 1 day before a service's billing date (09:10 IST)                    |
| `devportal.refresh_cloudflare_costs` | every 3 hours   | Fetches Cloudflare usage charges for Service Payments (needs `CLOUDFLARE_BILLING_TOKEN`)                 |

---

## 7. Security and networking

**Edge**

- Cloudflare terminates SSL for every `*.travingat.com` host and passes WebSockets through on `api.travingat.com` (the Media Engine socket, which no app uses today).
- No web port is open to the internet on any server: traffic arrives through Cloudflare tunnels, and nginx-proxy listens on main's loopback only. `travingat-edge-firewall` on main also drops direct connections to port 80. PostgreSQL (5432), Redis (6379) and the API (8000) are reachable inside `travingat-net` and over WireGuard (Postgres and Redis for the media server, the API for the load-test server), never from the internet. Media and load-test run `ufw`, allowing only SSH and WireGuard. See [Servers & Network](/tech-docs/Servers-and-Network).
- Cloudflare blocks requests that use default scripting User-Agents (for example `Python-urllib`). Server-to-server calls must send their own User-Agent. The backend's landing revalidation call does.

**Cookies and sessions**

- Creator login: one-time email code, then JWT `access_token` (24 hours) and `refresh_token` (14 days) cookies (`HttpOnly`, `SameSite=Lax`), both tied to one server-side session per device. Each refresh starts a new 14 days, so someone who visits at least every two weeks stays signed in. When the access cookie has lapsed, the next API call signs in from the refresh cookie and gets new cookies (backend `users/authentication.py`); a page render does the same through landing's proxy (`src/lib/session-refresh.ts`). Signing out, disabling the account or 14 days unused ends the session and refreshing with it.
- The waitlist sign-up and the code request carry a Cloudflare Turnstile token when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set (most people see nothing; the checkbox only appears when Cloudflare asks). The API checks it when `TURNSTILE_SECRET` is set and only refuses with `TURNSTILE_ENFORCE=true`.
- Which account a link continues as is one rule across the product (landing `src/lib/auth-session.ts`):

  | Scenario                                                                  | Behaviour                                                                                                                                                                       |
  | :------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | Generic button (marketing site, "Create explorer card"), nobody signed in | Ask for the email, verify with a one-time code                                                                                                                                  |
  | Generic button, someone signed in                                         | Continue as them; the Explorer Card create and edit screens show **Not you?** next to the email                                                                                 |
  | Link emailed to one person, nobody signed in                              | A valid link signs that email in by itself (one use); otherwise a code                                                                                                          |
  | Link emailed to one person, that email signed in                          | Continue; the link is left unused                                                                                                                                               |
  | Link emailed to one person, a different email signed in                   | That session is ended on the server and every copy of its cookies expired, then as above. A Get Featured link asks the invited email for a code instead (the link stays unused) |
  | **Not you?**                                                              | Ends the session (`POST /auth/signout` on the landing app) and goes to `travingat.com/explorer-card` to start again                                                             |
  | Link used, expired or unknown                                             | Signed out; the link's email verifies with a code, prefilled (unknown link: plain sign-in)                                                                                      |

  The person-specific links are the waitlist "Confirm my spot" link (`/waitlist/confirm`, which only ever ends a different account's session and never signs anyone in: confirming a spot is not a login) and every sign-in link the backend issues with `users/magic_links.issue_magic_link` (`/auth/link?token=…`): the Get Featured approval email, "changes requested", "Your Explorer Card is Ready" (**Edit** and **Apply to get featured**), **Create your explorer card** in the welcome and "profile submitted" emails, and **Apply Again** in "application not selected". Any email button that opens a page about the recipient's own account uses one of these; only buttons to public pages (a published card or profile) are plain links. "Create your explorer card" still ends on `travingat.com/explorer-card`, now signed in as the recipient, so that page's button continues as them. Sending a newer link of the same purpose marks older ones used (not deleted), so an older email's button still asks its own address for a code. Each token (`MagicLinkToken`) has a `purpose` that picks the destination from a fixed list in the landing app, so a link never carries its own redirect. Older approval emails link to `/get-featured/auth`, which runs the same handler. Pages never decide this themselves: a page can't set cookies, so the link's route handler has already made the session the right one by the time a page reads it.

- Admin and devportal login: a 6-digit code emailed to an active admin account (backend `admins` app; no passwords), then an `admin_session` cookie (`HttpOnly`, `SameSite=Lax`, 7 days; Cloudflare Access in front of admin and devportal asks for its own PIN every 24 hours). The cookie holds a random token matched against a server-side session, so signing out or disabling the account ends it at once. Super admins are only created with `manage.py create_superadmin`.
- Django's own session and CSRF cookies: `SameSite=Strict`, `Secure` in production.

**CORS:** the production origins only (`travingat.com`, `www`, `app`, `admin`, `devportal`); localhost only when `DEBUG` is on, and any other origin through `CORS_EXTRA_ORIGINS`.

**Headers:** the API, landing and admin send HSTS (1 day for now, a year once settled), `nosniff` and a referrer policy; the API and admin refuse to be shown in a frame. Landing and admin also send a Content-Security-Policy in report-only mode: browsers block nothing but report what they would have blocked to `POST /api/csp-report`, logged as `csp_violation` (see the Runbook).

**CI checks:** besides the tests, every repo's workflow runs a `security` job: known-vulnerable packages (`pip-audit`, `bun audit`) and committed secrets over the whole git history (`gitleaks`). It reports without holding the deploy for now.

**Rate limits (per DRF throttle)**

| Throttle                                                                                                                         | Limit                                                                                                                                                          |
| :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin sign-in code request                                                                                                       | 20 / hour per IP, 10 / hour per email                                                                                                                          |
| Admin sign-in code verify                                                                                                        | 30 / hour per IP, 20 / hour per email (and 5 wrong tries per code)                                                                                             |
| OTP request                                                                                                                      | 30 / hour per IP, 5 / hour per email (a warning goes to Sentry at 300 codes an hour site-wide)                                                                 |
| OTP verify                                                                                                                       | 60 / hour per IP, 20 / hour per email, 5 wrong tries per code, and 20 wrong codes a day per email and network (then locked for an hour)                        |
| Get Featured status check                                                                                                        | 60 / hour per IP                                                                                                                                               |
| Waitlist sign-up                                                                                                                 | 40 / hour per IP                                                                                                                                               |
| Email links (`verify-magic-link`, `magic-link-info`, `waitlist/confirm`, `waitlist/confirm-info`)                                | 30 / minute per IP                                                                                                                                             |
| Username check (`check-handle`)                                                                                                  | 120 / minute per IP                                                                                                                                            |
| Profile list                                                                                                                     | 60 / minute per IP                                                                                                                                             |
| Public profile read                                                                                                              | 120 / minute per IP (landing's own cached fetches are not counted)                                                                                             |
| Profile save (`POST`, `PUT`, `PATCH`; the Get Featured builder autosaves with `POST`)                                            | 60 / minute per user                                                                                                                                           |
| Get Featured application                                                                                                         | 5 / hour per user                                                                                                                                              |
| `attach-dimensions`, `heal-image`                                                                                                | 60 / minute per IP                                                                                                                                             |
| Link check (`check-link`, the Get Featured form and admin's featured requests; moved from the Next apps to Django on 2026-12-14) | 20 / minute per user or admin                                                                                                                                  |
| Explorer Card create                                                                                                             | 300 / hour per IP, 60 / hour per email                                                                                                                         |
| Explorer Card read                                                                                                               | 60 / minute per IP                                                                                                                                             |
| Explorer Card update                                                                                                             | 30 / minute per user                                                                                                                                           |
| Upload presign                                                                                                                   | 2,500 / hour per user; 60 / day for a user not yet approved for Get Featured; 5,000 / hour per admin account                                                   |
| Media Engine optimize                                                                                                            | 1,000 / hour per user; 5,000 / hour per admin account                                                                                                          |
| Everything else (backstop)                                                                                                       | 300 / minute per IP signed out, 600 / minute per user or admin; never counts health checks, `/metrics`, devportal's server token, or our own containers' calls |
| Waitlist confirmation email                                                                                                      | 1 per 2 minutes and 3 a day per address (the sign-up still succeeds)                                                                                           |

The place search and location detection (`/api/locations/search`, `/api/locations/detect`) run in the landing and admin apps, not Django: 30 and 10 lookups a minute per visitor (in memory, per copy of the app), queries over 100 characters ignored, and answers from Photon and Nominatim cached for a day (by lower-cased query, and by coordinates rounded to about 1 km); a 429 from Photon is never retried.

A 429 says what happened in plain words: "Too many requests in a short time" for a read, "You've made multiple updates recently" for a change, with how long to wait ("less than a minute" under 60 seconds) and a `Retry-After` header.

The landing server forwards each visitor's address to the backend, so a per-IP limit counts the visitor, never the
landing container (calls from our own containers without a visitor behind them are not counted).

**Upload and content limits** (for users; the admin app is not limited): photos only (video types are refused), at most 25 MB each (5 MB for a thumbnail),
checked when the upload URL is issued and again on the stored file before it is processed (an oversized file is
deleted). A profile can have at most 50 collections, 200 countries and 2,000 photos in all; a save over that is
refused with a message. More than 30 photos in one country or collection are trimmed to 30 when saved (the
builder allows 30; profiles from before 2026-11-06 hold more). Admins are not capped.

Limits count IPv6 visitors per /64 network (one home or phone gets a whole /64), and IPv4 per address. If Redis
can't be reached, the two code-verify limits refuse with **503** and `Retry-After: 30` ("Sign-in is briefly
unavailable") rather than letting guesses through; every other limit lets the request through.

User sign-in codes are 6 digits (since 2026-12-15), and the email's subject starts with the code, so Gmail's "Copy
code" chip and the iPhone keyboard's "From Mail" autofill can pick it up; a whole autofilled code is spread over the
boxes. From 2026-12-14 to 12-15 they were 6 capital letters and digits, which Gmail didn't recognise; those still
match until they expire. 4-digit codes are no longer accepted. Typed codes are matched ignoring spaces and dashes.
`request-otp` answers `code_length`, and every sign-in form (both landing forms and the Framer component) shows
that many boxes. Admin codes are separate: still 6 digits.

**Email budget:** all mail goes through one Gmail account, which refuses mail past its daily limit (sign-in codes
included). The backend counts every email per UTC day (`core/mail_budget.py`): a WARNING at 70% of
`EMAIL_DAILY_BUDGET` (default 500), and from 90% the waitlist confirmation and "Explorer Card is ready" emails are
skipped so what is left goes to sign-in codes.

**Alerts:** these thresholds are also sent to Sentry as warnings, one Sentry issue each, so Sentry emails on the
first one: the email budget at 70% and at 90%, 300 sign-in codes in an hour, and an email locked out after 20
wrong codes. They carry counts only, never the email address.

**Observability**

- JSON logs carry a request ID (`X-Request-ID`) from `RequestIDMiddleware`.
- Prometheus metrics are at `/metrics` (token-protected), and the health check is at `/api/health`.
- Sentry captures exceptions from both web requests and Celery tasks.

---

## 8. Core data relationships

```mermaid
erDiagram
    User ||--o| FeaturedProfile : owns
    User ||--o| ExplorerCard : has
    User ||--o{ MediaAsset : uploads
    User ||--o| UserStorage : tracks
    User ||--o{ WaitlistEntry : "matched by email"
    FeaturedProfile ||--o{ ProfileCountryGroup : "country folders"
    FeaturedProfile ||--o{ ProfileCollection : collections
    MediaAsset ||--o{ MediaVariant : produces
    MediaAsset ||--o{ MediaJob : processes
    MediaJob ||--o{ JobLog : records
    DevportalImageUpload }o..o| MediaAsset : "bare UUID, no FK"
```

Column-level detail is in [Data Model](/tech-docs/Data-Model) and [Media Engine](/tech-docs/Media-Engine). `ServiceSubscription` (devportal cost tracking) has no link to users; its `owner` is a name.

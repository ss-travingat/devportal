---
title: Servers & Network
description: The three production servers, the dev server and Vercel, how Cloudflare and WireGuard join them, the firewalls, where the Media Engine runs, monitoring, deploys, and what breaks when one piece is down.
category: Architecture
author: Travingat Engineering
updatedAt: 2027-01-01
---

# Servers & Network

Travingat runs on **three Contabo servers** plus **Vercel**, with **Cloudflare** in front of everything. The servers talk to each other over a private, encrypted **WireGuard** network, and no server accepts web traffic straight from the internet.

| Server                       | Job                                                                                                  | Size                                    | WireGuard address |
| :--------------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------------- | :---------------- |
| **Main**                     | The public app: API, the web app (landing), Postgres, Redis, background jobs that aren't photos      | 6 vCPU, 12 GB RAM, 300 GB NVMe          | `10.8.0.1`        |
| **Media** (the Media Engine) | Photo processing only: turns every upload into AVIF and a thumbnail                                  | 8 vCPU AMD EPYC, 24 GB RAM, 450 GB NVMe | `10.8.0.2`        |
| **Load-test** (tools)        | Admin dashboard, monitoring (Grafana, Prometheus, Loki, Uptime Kuma), CI runners, the load generator | 4 vCPU, 8 GB RAM                        | `10.8.0.3`        |
| **Vercel**                   | The developer portal (`devportal.travingat.com`)                                                     | managed                                 | none              |
| **Dev** (since 2026-12-22)   | A full copy of the app for testing: `dev.`, `dev-api.`, `dev-admin.travingat.com`. See [section 12](#12-dev-server) | 6 vCPU, 11 GB RAM, 193 GB disk          | none (not on it)  |

The rule since 2026-12-17: **main runs only what the public app needs.** Anything internal goes on the load-test server, and photo work goes on the media server.

Server IPs aren't written here: they are in each repo's `SSH_HOST` / `MEDIA_SSH_HOST` / `DEV_SSH_HOST` secrets. For the containers' resource limits and the deploy commands, see [Architecture](/tech-docs/Techstack) and the [Runbook](/tech-docs/Runbook).

---

## 1. The big picture

```mermaid
flowchart LR
    Visitor["Visitors & creators"]
    Team["Travingat team"]

    subgraph CF["Cloudflare"]
        Edge["Edge: DNS, SSL, DDoS & bot filter,\nAccess, Worker, Turnstile"]
        R2[("R2 storage\ncdn.travingat.com")]
    end

    Framer["travingat.com\nFramer marketing site"]
    Vercel["Vercel\ndevportal.travingat.com"]

    subgraph Main["Main server · 10.8.0.1"]
        MainApp["api. + app.travingat.com\nAPI, landing x3, Postgres, Redis,\nCelery maintenance / email / beat"]
    end

    subgraph Media["Media server · 10.8.0.2"]
        MediaApp["Media Engine\nCelery images, images-bulk, thumbnails"]
    end

    subgraph Tools["Load-test server · 10.8.0.3"]
        ToolsApp["admin. grafana. status.travingat.com\nCI runners, load generator"]
    end

    Visitor -->|HTTPS| Edge
    Team -->|HTTPS| Edge
    Edge --> Framer
    Edge -->|"tunnel (main)"| MainApp
    Edge -->|"tunnel (load-test)"| ToolsApp
    Edge --> Vercel
    Vercel -->|"API calls via api.travingat.com"| Edge

    MediaApp <-->|"WireGuard: Postgres, Redis"| MainApp
    ToolsApp <-->|"WireGuard: API, metrics, logs"| MainApp
    ToolsApp <-->|"WireGuard: metrics"| MediaApp

    Visitor -->|"photos load from CDN,\nuploads go straight to R2"| R2
    MainApp --> R2
    MediaApp --> R2
```

Three things to take from this:

1. **Every public request enters through Cloudflare.** Main and load-test each run a Cloudflare tunnel (`cloudflared`), an outbound connection to Cloudflare, so neither has a web port open to the internet.
2. **The servers only talk to each other over WireGuard.** Postgres and Redis are never reachable from the internet, only from the media server on the private network.
3. **Photos never pass through a web server.** Browsers upload straight to R2. The media server downloads each photo from R2, encodes it, and puts the result back.

---

## 2. Cloudflare

Cloudflare does seven jobs for us:

| Job            | What it does                                                                                                                                                                                                                                               |
| :------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DNS**        | Every `*.travingat.com` name. Tunnel hostnames create their own proxied records: never add an `A` record pointing at a server's IP, which would bypass the tunnel                                                                                          |
| **SSL**        | Terminates HTTPS for every host (free edge certificate). Behind it, the tunnels carry plain HTTP to the servers' loopback addresses                                                                                                                        |
| **Tunnels**    | Three of them: main's serves `api.` and `app.`, the load-test server's serves `admin.`, `grafana.` and `status.`, the dev server's serves `dev.`, `dev-api.` and `dev-admin.`                                                                                                                                           |
| **Access**     | Zero Trust login (one-time PIN, policy `Travingat team`, every 24 hours) in front of `admin.` and `devportal.`, with a bypass for `admin.travingat.com/api/health`. `app.` and `api.` are public                                                           |
| **Worker**     | On `travingat.com`: Framer's own pages go to Framer; any other path (a username) redirects to `app.travingat.com/<username>`                                                                                                                               |
| **R2 + CDN**   | Buckets `travingat` (photos, public at `cdn.travingat.com`), `travingat-assets` (devportal's Asset uploads) and `travingat-db-backups` (private). No bandwidth fees                                                                                             |
| **Protection** | DDoS and bot filtering, WebSockets passed through on `api.` (the Media Engine socket, unused today), Turnstile on the waitlist and sign-in code forms. Default script User-Agents such as `Python-urllib` get 403, so our own server-to-server calls send a custom one |

### Which hostname goes where

```mermaid
flowchart LR
    subgraph Names["Hostnames"]
        apex["travingat.com"]
        app["app.travingat.com"]
        api["api.travingat.com"]
        admin["admin.travingat.com"]
        graf["grafana.travingat.com"]
        status["status.travingat.com"]
        dev["devportal.travingat.com"]
        cdn["cdn.travingat.com"]
    end

    Worker["Cloudflare Worker"]
    Access["Cloudflare Access\none-time PIN"]

    subgraph T1["Tunnel on main"]
        NP["nginx-proxy\n127.0.0.1:80"]
    end
    subgraph T2["Tunnel on load-test"]
        A3000["admin\nlocalhost:3000"]
        G3030["Grafana\nlocalhost:3030"]
        K3002["Uptime Kuma\nlocalhost:3002"]
    end

    apex --> Worker
    Worker -->|"Framer pages"| Framer["Framer"]
    Worker -->|"/username"| app
    app --> NP
    api --> NP
    NP -->|"Host: app."| Landing["travingat-landing x3"]
    NP -->|"Host: api."| Backend["travingat-backend"]
    admin --> Access --> A3000
    graf --> G3030
    status --> K3002
    dev --> Access
    Access -->|"devportal"| Vercel["Vercel"]
    cdn --> R2[("R2 bucket travingat")]
```

### One request, end to end

```mermaid
sequenceDiagram
    autonumber
    actor V as Visitor
    participant CF as Cloudflare edge
    participant T as cloudflared on main
    participant N as nginx-proxy
    participant L as travingat-landing
    participant B as travingat-backend
    participant DB as Postgres

    V->>CF: GET https://app.travingat.com/mayaroams
    CF->>CF: SSL, bot filter, adds CF-Connecting-IP
    CF->>T: over the tunnel (outbound connection from main)
    T->>N: http://127.0.0.1:80
    N->>L: picks the container by Host
    L->>B: internal call over travingat-net (forwards the visitor's address)
    B->>DB: query
    DB-->>B: rows
    B-->>L: JSON
    L-->>V: rendered page (back the same way)
```

Because the only way to nginx-proxy is the tunnel, every request carries Cloudflare's `CF-Connecting-IP`, and the rate limits trust it as the visitor's address. That is why port 80 must never be opened to the internet.

---

## 3. WireGuard: the private network

The three servers form a **full mesh**: each one has a direct, encrypted link to the other two on UDP port `51820`. Each link carries only the traffic in the diagram below.

```mermaid
flowchart LR
    subgraph M["Main · 10.8.0.1"]
        PG[("Postgres :5432")]
        RD[("Redis :6379")]
        API["API :8000"]
        NGX["nginx-proxy :80\n(load tests only)"]
        EXP["exporters\n:9100 :8080 :9187 :9121"]
        PT["Promtail"]
    end

    subgraph D["Media · 10.8.0.2"]
        W["photo workers"]
        MEXP["exporters\n:9100 :8080"]
    end

    subgraph L["Load-test · 10.8.0.3"]
        ADM["admin"]
        PROM["Prometheus"]
        LOKI["Loki :3100"]
        GEN["load generator"]
    end

    W -->|"jobs"| RD
    W -->|"reads / writes"| PG
    ADM -->|"every admin action"| API
    PROM -->|"scrape /metrics"| API
    PROM -->|"scrape"| EXP
    PROM -->|"scrape"| MEXP
    PT -->|"push logs"| LOKI
    GEN -.->|"only while a load test is on"| NGX
```

**What listens on a WireGuard address**

| Address    | Port                   | What                                         | Who may connect                                                     |
| :--------- | :--------------------- | :------------------------------------------- | :------------------------------------------------------------------ |
| `10.8.0.1` | 5432                   | Postgres                                     | Media server only                                                   |
| `10.8.0.1` | 6379                   | Redis (password)                             | Media server only                                                   |
| `10.8.0.1` | 8000                   | API                                          | Load-test server (admin, Prometheus)                                |
| `10.8.0.1` | 9100, 8080, 9187, 9121 | node, cAdvisor, Postgres and Redis exporters | Load-test server (Prometheus)                                       |
| `10.8.0.1` | 80                     | nginx-proxy                                  | Load-test server, only during a load test (`lt.sh generator-allow`) |
| `10.8.0.2` | 9100, 8080             | node and cAdvisor exporters                  | WireGuard peers                                                     |
| `10.8.0.3` | 3100                   | Loki                                         | Main's Promtail                                                     |

Every published port names its address (`10.8.0.1:5432:5432`, never `0.0.0.0`). Docker publishes ports around a host firewall, so the address is what keeps these ports off the internet.

**Boot order matters.** Postgres and Redis bind to `10.8.0.1`, which only exists once `wg0` is up. Both main and media therefore start Docker after `wg-quick@wg0` (a systemd drop-in), and `net.ipv4.ip_nonlocal_bind=1` lets a container bind the address anyway if `wg0` ever fails, so the public site stays up and only the private links are down.

```mermaid
flowchart LR
    Boot["Server boots"] --> WG["wg-quick@wg0\n10.8.0.x appears"]
    WG --> Docker["Docker starts"]
    Docker --> Containers["Containers bind\n127.0.0.1 and 10.8.0.x ports"]
    Boot --> CFD["cloudflared\n(main, load-test)"]
    Boot --> FW["travingat-edge-firewall\n(main)"]
```

Set up with `backend/scripts/setup_wireguard.sh` (main and media). The load-test peer was added by hand on 2026-12-17. Config: `/etc/wireguard/wg0.conf` on each server. `wg show` lists the peers and their last handshake.

---

## 4. Firewalls

```mermaid
flowchart TB
    Internet["Internet"]

    subgraph MainFW["Main"]
        EF["travingat-edge-firewall (iptables)\ndrops direct connections to web port 80, IPv4 + IPv6"]
        TT["chain TRAVINGAT-TOOLS\nload-test peer: only 8000 and exporter ports;\nnever Postgres, Redis or SSH"]
        LB["nginx-proxy published on 127.0.0.1:80 only"]
    end

    subgraph MediaFW["Media · ufw, deny by default"]
        MU["allow: SSH\nallow: UDP 51820 from main and load-test"]
    end

    subgraph ToolsFW["Load-test · ufw, deny by default"]
        TU["allow: SSH\nallow: UDP 51820 from main and media\nweb tools on 127.0.0.1 only"]
    end

    Internet -.->|"blocked"| EF
    Internet -->|"SSH, keys only"| MainFW
    Internet -->|"SSH, keys only"| MediaFW
    Internet -->|"SSH, keys only"| ToolsFW
```

- **Main** has no `ufw`. Its protection is layered: nginx-proxy listens on loopback only, and `travingat-edge-firewall` (a systemd service from the `travingat-loadtest` repo, `server/firewall/`) drops direct web connections and fences the load-test peer into chain `TRAVINGAT-TOOLS`. The load-test server is restricted because it also runs CI jobs. `systemctl stop travingat-edge-firewall` removes the rules if you suspect they are blocking something.
- **Media** serves nothing: SSH and WireGuard only.
- **Load-test** publishes admin, Grafana, Prometheus and Uptime Kuma on `127.0.0.1` for its own tunnel; Loki also listens on `10.8.0.3`.
- **SSH** uses one deploy key on all four servers (dev included); password login is off. Dev also rate-limits SSH, except from the CI runner.

---

## 5. Main server: the public app

```mermaid
flowchart TB
    CFD["cloudflared (systemd)"] --> NP["nginx-proxy\n127.0.0.1:80"]

    subgraph Net["Docker network travingat-net"]
        NP -->|"app."| LAND["travingat-landing x3"]
        NP -->|"api."| BE["travingat-backend\ngunicorn, 6 Uvicorn workers"]
        LAND -->|"http://travingat-backend:8000"| BE
        BE --> DB[("travingat-db\nPostgres 18")]
        BE --> RD[("travingat-redis\nRedis 7")]
        CB["celery-beat\nschedule"] --> RD
        RD --> CM["celery-maintenance\nbackups, scans, cleanups"]
        RD --> CE["celery-email\nsign-in codes, emails"]
        CM --> DB
    end

    EXP["exporters + Promtail"] -->|"WireGuard"| Tools["load-test server"]
    CM -->|"hourly pg_dump"| R2B[("R2 travingat-db-backups")]
    CE -->|SMTP| Gmail["Gmail"]
```

| What          | Containers                                                                                                                                                                |
| :------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web           | `nginx-proxy`, `travingat-landing`, `-2`, `-3` (three copies of the web app), `travingat-backend`                                                                         |
| Data          | `travingat-db` (Postgres 18, 3 CPU / 4 GB, `max_connections 150`), `travingat-redis` (Celery broker, Channels layer, cache; password, AOF, `maxmemory 1gb`, `noeviction`) |
| Background    | `travingat-celery-maintenance`, `travingat-celery-email`, `travingat-celery-beat`                                                                                         |
| Observability | `travingat-node-exporter`, `travingat-cadvisor`, `travingat-postgres-exporter`, `travingat-redis-exporter`, `travingat-promtail`                                          |
| Other         | `travingat-loadtest-mailpit` catches all email while load-test mode is on, and is otherwise idle                                                                          |
| On the host   | `cloudflared`, `wg-quick@wg0`, `travingat-edge-firewall`                                                                                                                  |

`travingat-celery-image` and `travingat-celery-thumbnail` still exist in the compose file but run at **0** copies: photo work is on the media server (`MEDIA_SERVER=remote`, §6). When every core is busy, Postgres and Redis get CPU first, then the API, the web app, email, and maintenance last.

---

## 6. Media server: the Media Engine

The media server runs only photo workers. It has no API, database, Redis, web server or tunnel. It reaches main's Postgres and Redis over WireGuard and reads and writes files in R2. Same code and Docker image as main (`backend/docker-compose.media.yml`), started with `.env.prod` (a copy of main's) plus `.env.media`, which points `DATABASE_URL` and `REDIS_URL` at `10.8.0.1`.

| Container                                       | Queue         | Slots | CPU / memory cap          | What it does                                                                             |
| :---------------------------------------------- | :------------ | :---- | :------------------------ | :--------------------------------------------------------------------------------------- |
| `travingat-media-image`                         | `images`      | 28    | 7 CPU, 17 GB              | Photos people just uploaded                                                              |
| `travingat-media-image-bulk`                    | `images-bulk` | 4     | 1 CPU, 3 GB, low priority | Backfill: the 2-hourly unoptimised scan, the nightly thumbnail scan, admin's "retry all" |
| `travingat-media-thumbnail`                     | `thumbnails`  | 2     | 1 CPU, 1 GB               | 720px thumbnails                                                                         |
| `travingat-media-video`                         | `videos`      | 1     | 2 CPU, 4 GB               | **Not started.** Start it (`--profile video`) before creators can upload video           |
| `travingat-node-exporter`, `travingat-cadvisor` |               |       | small                     | Metrics on `10.8.0.2` for Prometheus                                                     |

All workers are pinned to cores 1–7, so core 0 stays free for SSH, Docker and WireGuard however busy the photo work gets. New uploads get four times the CPU weight of backfill, so a rescan never slows a fresh upload. Encoding uses AVIF effort 2 (`AVIF_EFFORT`).

### One photo, across the servers

```mermaid
sequenceDiagram
    autonumber
    actor U as Creator's browser
    participant API as API (main)
    participant R as Redis (main)
    participant W as Media worker (media)
    participant R2 as Cloudflare R2
    participant DB as Postgres (main)
    actor D as devportal dashboard

    U->>API: presign upload (via Cloudflare)
    API-->>U: presigned R2 URL
    U->>R2: PUT photo.jpg (straight to R2)
    U->>API: POST /api/media-engine/optimize
    API->>DB: MediaAsset + MediaJob PENDING
    API->>R: queue job on "images"
    R-->>W: job (over WireGuard)
    W->>DB: MediaJob PROCESSING (over WireGuard)
    D->>API: polls job status every 3-6 s
    W->>R2: download original
    W->>W: libvips: resize, AVIF, blurhash
    W->>R2: upload photo.avif + 720px thumbnail, delete original
    W->>DB: variants, rows re-pointed to .avif, SUCCESS
    W->>R: queue thumbnail / landing revalidation
    D->>API: next poll shows SUCCESS
```

### Rollout modes

`MEDIA_SERVER` in main's `.env.prod` decides where photos are processed. `scripts/deploy_production.sh` reads it on every deploy.

```mermaid
flowchart LR
    local["local\nall photo work on main\n(before 2026-12-16)"]
    shared["shared\nPostgres + Redis also on 10.8.0.1\nboth servers process photos"]
    remote["remote: LIVE since 2026-12-16\nmain's photo workers at 0\nmedia server does it all"]
    local -->|"wg0 up"| shared
    shared -->|"media server healthy"| remote
    remote -.->|"rollback: set shared + deploy"| shared
```

- **Rollback** if the media server is lost: set `MEDIA_SERVER=shared` in main's `.env.prod` (and `~/.env.backend`) and redeploy. Main's own workers start taking photos again (6 at a time, about 50 a minute).
- **Throughput:** about 73 photos a minute at full CPU (measured 2026-12-16 at effort 3); effort 2 cuts encode CPU by about a third. Each worker slot opens a Postgres connection, so 28 + 4 + 2 from here count against main's `max_connections 150`.
- **Interrupted jobs are safe.** Jobs are acknowledged only when done (`acks_late`), so a job cut off by a deploy or a crash goes back to the queue; Redis holds it for up to an hour (`visibility_timeout`). A deploy gives running jobs 120 seconds to finish.

Pipeline details (encoding, retries, data model, HEIC) are in [Media Engine](/tech-docs/Media-Engine).

---

## 7. Load-test server: internal tools

```mermaid
flowchart TB
    CFD["cloudflared (systemd)"]

    subgraph Tools["Load-test server · 10.8.0.3"]
        ADM["travingat-admin\n127.0.0.1:3000"]
        GRAF["travingat-grafana\n127.0.0.1:3030"]
        KUMA["travingat-uptime-kuma\n127.0.0.1:3002"]
        PROM["travingat-prometheus\n127.0.0.1:9090"]
        LOKI["travingat-loki\n10.8.0.3:3100"]
        NE["travingat-node-exporter"]
        RUN["GitHub Actions runners\nbackend, landing, admin"]
        TEST[("travingat-test-db\ntravingat-test-redis\nfor CI")]
        GEN["k6 load generator"]
    end

    CFD -->|"admin."| ADM
    CFD -->|"grafana."| GRAF
    CFD -->|"status."| KUMA
    ADM -->|"WireGuard\nhttp://10.8.0.1:8000"| API["API on main"]
    GRAF --> PROM
    GRAF --> LOKI
    PROM --> NE
    RUN --> TEST
```

- **Admin** (`travingat-admin`) calls the API at `http://10.8.0.1:8000`, so `10.8.0.1` must stay in the backend's `ALLOWED_HOSTS`. It is not load-tested.
- **Monitoring** lives here so that Uptime Kuma can still alert when main is down. It isn't deployed by CI: copy `backend/monitoring/` to `/root/travingat/monitoring` and run `docker compose -f docker-compose.tools.yml up -d`.
- **CI runners:** six repo-level runners, two per repo (`loadtest-<repo>` and `loadtest-<repo>-2` in `/home/runner/runner-<repo>[-2]`, label `travingat-ci`, systemd services), run every dev and production deploy. Two per repo let a run's jobs go side by side (tests beside typecheck/lint or the security check); the workflows' `concurrency` still keeps one run per repo at a time. Delete the repo variable `CI_RUNNER` to fall back to GitHub's runners if this server is down.
- **Load tests** share its 4 cores with CI, admin and monitoring; the node exporter here (`node-tools`) shows whether a test is starving them.

---

## 8. Monitoring and alerts

```mermaid
flowchart LR
    subgraph Main["Main"]
        BE["API /metrics\n(token)"]
        EXP["exporters"]
        PT["Promtail\nall container logs"]
        CM["celery-maintenance\nhourly backup"]
    end
    subgraph Media["Media"]
        MEXP["exporters"]
    end
    subgraph Tools["Load-test"]
        PROM["Prometheus\n14 days"]
        LOKI["Loki"]
        GRAF["Grafana"]
        KUMA["Uptime Kuma"]
    end
    Sentry["Sentry"]
    Public["Public URLs via Cloudflare"]

    PROM -->|"every 30 s, WireGuard"| BE
    PROM --> EXP
    PROM --> MEXP
    PT -->|"WireGuard"| LOKI
    GRAF --> PROM
    GRAF --> LOKI
    KUMA -->|"health checks"| Public
    CM -->|"heartbeat ping"| KUMA
    BE -->|"errors, alerts"| Sentry
    Media -->|"task failures"| Sentry
```

| Tool            | Where                       | Watches                                                                                                                             |
| :-------------- | :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| Prometheus      | load-test                   | Jobs `django-backend`, `node`/`cadvisor`/`postgres`/`redis` (main), `node-media`/`cadvisor-media` (media), `node-tools` (load-test) |
| Loki + Promtail | load-test, Promtail on main | Every container log on main, searchable in Grafana                                                                                  |
| Grafana         | `grafana.travingat.com`     | Dashboards over Prometheus and Loki                                                                                                 |
| Uptime Kuma     | `status.travingat.com`      | The public sites and API; a push monitor alerts when the hourly backup stops pinging                                                |
| Sentry          | cloud                       | Exceptions from the API and every Celery worker (both servers), plus threshold alerts (email budget, sign-in floods)                |

---

## 9. Deploys

Every push to `main` goes to the **dev server**, once the unit tests and checks have passed. Only a **release tag** (a version such as `v0.1.1`, on a commit of `main`) goes to production.

```mermaid
flowchart TB
    PushMain["git push origin main"]
    PushTag["git push origin v0.1.1\n(release tag, on main)"]

    subgraph GH["GitHub Actions (runners on the load-test server)"]
        T["test: ruff, manage.py check,\nDjango tests, security scan\n(landing, admin: typecheck, build)"]
        E2E["e2e: browser tests of landing and admin,\nrun on the dev server in a throwaway stack.\nRelease tags only: one failure stops the deploy"]
        N["Every night: the same browser tests\non what dev runs"]
        DD["deploy-dev\nrsync the commit to dev,\ndeploy-dev.sh for that app"]
        RC["release-check:\ntag is on main"]
        DM["deploy (backend)\nSSH to main, reset to the tag,\ndeploy_production.sh"]
        DMed["deploy-media\nrsync the commit,\ndeploy_media.sh"]
        DL["landing: deploy to main"]
        DA["admin: rsync to load-test"]
    end

    PushMain --> T --> DD --> Dev["Dev server\nrebuild that app,\nhealth check"]
    PushTag --> T --> E2E
    N -.-> Dev
    PushTag --> RC
    E2E --> DM
    E2E --> DL
    E2E --> DA
    RC --> DM --> DMed
    RC --> DL
    RC --> DA

    DM --> Main["Main\nrelease container runs migrations,\nnew API must turn healthy\nor it rolls back to :previous"]
    DMed --> Media["Media\nrebuild workers, wait for ping,\nelse previous image"]
    DL --> Main
    DA --> Tools["Load-test\nrebuild travingat-admin"]
    Push2["git push (devportal)"] --> Vercel["Vercel builds and deploys"]
```

- **Release:** `git tag v0.1.2 origin/main && git push origin v0.1.2`, in each repo you want released, with the next version number (`v0.1.x` for fixes, `v0.x` for features). Each release is recorded in the [Production Changelog](/changelog). A tag on a commit that isn't on `main` fails `release-check`.
- **Browser tests guard production.** On a release tag, the `e2e` job copies the commit to the dev server and runs `deploy/e2e/gate.sh` (backend repo) there: a throwaway database, Redis, mail catcher and API (containers `travingat-test-*`), and the real browsers. It never touches the live dev site or its data. A backend release runs both apps' suites, a frontend release its own; the full apply → approve → build → publish journey runs every time. The commit is tested with what dev runs of the other two repos.
- **Dev deploys don't wait for them.** Instead, everything on dev is tested every night at 2:30 AM IST (`e2e-nightly.yml`, backend repo). To run it now: `gh workflow run e2e-nightly.yml` in the backend repo, or Actions → Nightly browser tests → Run workflow.
- **A change across repos:** push the backend first and let it deploy, then landing or admin.
- **One at a time:** a test run and a dev deploy share one lock, so pushes to several repos queue up, and a dev deploy during a test run waits for it to end.
- **Order matters for the backend:** main deploys first, so migrations run before the media workers start on the new code.
- The media, load-test and dev servers have **no GitHub access** (the org disables deploy keys): CI copies each commit there with rsync, and a `REVISION` file names the commit.
- `deploy-media` runs only on a tag and when the repo variable `MEDIA_SERVER_ENABLED=true`.
- Devportal has no dev copy: it is one Vercel site with a Production / Dev switch (see [section 12](#12-dev-server)).

---

## 10. When one piece is down

```mermaid
flowchart TB
    Q{"What is down?"}
    Q --> M["Main server"]
    Q --> D["Media server"]
    Q --> T["Load-test server"]
    Q --> W["WireGuard"]
    Q --> C["Cloudflare tunnel on main"]

    M --> M1["Public app and API down.\nAdmin and devportal show errors.\nUptime Kuma alerts."]
    D --> D1["Site works. New photos show\ntheir original until processed;\njobs wait in Redis.\nLong outage: MEDIA_SERVER=shared"]
    T --> T1["Site works. Admin, Grafana,\nstatus page and alerts down.\nDeploys hang: delete CI_RUNNER"]
    W --> W1["Site works. Photos stop processing,\nadmin can't reach the API,\nno metrics or logs"]
    C --> C1["Cloudflare 502/1033 on app. and api.\nsystemctl restart cloudflared"]
```

Step-by-step fixes for each case are in the [Runbook](/tech-docs/Runbook).

---

## 11. Port and address reference

| Server    | Public (internet)                                       | Loopback only                                                                         | WireGuard                                                                                                         |
| :-------- | :------------------------------------------------------ | :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------- |
| Main      | SSH (key only)                                          | nginx-proxy `:80` (tunnel), Postgres `:5432`                                          | Postgres `:5432`, Redis `:6379`, API `:8000`, exporters `:9100 :8080 :9187 :9121`, nginx-proxy `:80` (load tests) |
| Media     | SSH (key only)                                          | none                                                                                  | exporters `:9100 :8080`                                                                                           |
| Load-test | SSH (key only)                                          | admin `:3000`, Grafana `:3030`, Uptime Kuma `:3002`, Prometheus `:9090`, Loki `:3100` | Loki `:3100`                                                                                                      |
| Dev       | SSH (key only, rate-limited; the CI runner exempt)      | nginx-proxy-dev `:80` (tunnel)                                                        | none                                                                                                              |
| Main, media, load-test | UDP `51820` from the other two servers only (WireGuard) |                                                                                       |                                                                                                                   |

---

## 12. Dev server

A separate copy of the whole app, so changes can be tried before they reach production. It shares **nothing** with production that could change production data: its own database, Redis, storage buckets and secrets.

```mermaid
flowchart LR
    Team["Travingat team"]
    DP["devportal\nswitch set to Dev"]

    subgraph CF["Cloudflare"]
        Edge["Edge"]
        R2D[("R2 bucket travingat-dev\n+ travingat-dev-db-backups")]
        CDN[("cdn.travingat.com\nlanding assets, read only")]
    end

    subgraph Dev["Dev server · stack travingat-dev"]
        NP["nginx-proxy-dev\n127.0.0.1:80"]
        BE["backend-dev\ngunicorn, 2 workers"]
        LA["landing-dev"]
        AD["admin-dev"]
        WM["worker-media-dev\nimages, thumbnails, videos"]
        WG["worker-general-dev\nmaintenance, email"]
        BT["beat-dev"]
        DB[("Postgres 18\ntravingat_dev")]
        RD[("Redis")]
    end

    Gmail["Gmail SMTP\n(the production account)"]
    Sentry["Sentry\n(production project,\nenvironment=dev)"]

    Team --> Edge
    Edge -->|"tunnel: dev., dev-api., dev-admin."| NP
    NP --> LA
    NP --> BE
    NP --> AD
    DP -->|"dev-api, service token"| Edge
    BE --> DB
    BE --> RD
    WM --> R2D
    BE --> R2D
    LA --> CDN
    WG --> Gmail
    BE --> Sentry
```

| What                 | Dev                                                                                                                                       |
| :------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| Sites                | `dev.travingat.com` (landing), `dev-api.travingat.com` (API), `dev-admin.travingat.com` (admin)                                           |
| Where on the server  | `/root/travingat/dev-stack`: `compose.yml`, `deploy-dev.sh`, `gen-env.sh`, `harden.sh` (copies of `backend/deploy/dev/`), code in `src/`  |
| Secrets              | Only on the server: `.env` and `env/*.env`. Never copied by CI                                                                            |
| Database             | Its own Postgres. Admin accounts are the same people as production; other data is test data                                               |
| Photos and files     | R2 bucket `travingat-dev`, through a key that can only reach the two dev buckets. Backups go to `travingat-dev-db-backups`                |
| Landing images, fonts | Read from production's `cdn.travingat.com/landingpage-assets` (read only)                                                                |
| Email                | Real email through the production Gmail account, capped at 100 a day                                                                      |
| Errors               | The production Sentry project with `environment=dev`. Filter alerts on `environment:production`                                           |
| Safety nets          | Inside the containers `app.`, `api.` and `admin.travingat.com` resolve to the dev server itself, so no code path can call production      |
| Hardening            | Keys-only SSH, ufw (SSH only), fail2ban, automatic security updates (cloudflared included), 4 GB swap. Clock in IST                       |

**Deploys.** A push to `main` in backend, landing or admin deploys that app here (see [section 9](#9-deploys)). By hand, from a Mac with the repos side by side: `backend/deploy/dev/push-code.sh`, then on the server `cd /root/travingat/dev-stack && ./deploy-dev.sh backend` (or `landing`, `admin`; no argument rebuilds everything).

**Devportal's Production / Dev switch.** The Media engine and Asset uploads pages have a switch at the top. Set to **Dev**, devportal sends only the media calls (`/api/media`, `/api/internal/devportal/media`, `/api/profiles/orphans`, `/api/upload/presign`) to `dev-api.travingat.com`, signed with the dev service token (`DEV_DEVPORTAL_API_TOKEN` in Vercel). Your production sign-in is checked first and is never sent to dev. Sign-in, Service Payments and everything else always use production. Details: [Media Engine](/tech-docs/Media-Engine).

The **Framer component previews** (Waitlist bars, Get Featured) have the same switch. They call the app straight from the browser, so on **Dev** they talk to `dev.travingat.com` and sign-ups, applications and emails go to the dev database. On **Production** anything submitted there is real.


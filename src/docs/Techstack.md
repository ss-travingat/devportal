---
title: Architecture — Production Infrastructure
description: How Travingat runs in production — services and domains, the Contabo host and its containers, the database and backups, storage buckets, background jobs, and security settings.
category: Architecture
author: Travingat Engineering
updatedAt: 2026-12-17
---

# Architecture — Production Infrastructure

Travingat runs on a single Contabo VPS with Docker, behind Cloudflare. The VPS hosts the Django backend, PostgreSQL, Redis, the Celery workers, and the two customer-facing Next.js apps. The developer portal is the exception: it is hosted on Vercel.

---

## 1. System overview

```mermaid
flowchart TD
    User["Browsers"] -->|HTTPS| CF["Cloudflare\nSSL, DDoS protection, Access, WebSockets"]
    Team["Travingat team"] -->|HTTPS| Vercel["Vercel\ndevportal.travingat.com"]

    subgraph Main["Main server (Contabo): the public app only"]
        Nginx["nginx-proxy\nroutes by host name"]
        Landing["travingat-landing\napp.travingat.com"]
        Backend["travingat-backend\napi.travingat.com"]
        DB[("travingat-db\nPostgreSQL 18")]
        Redis[("travingat-redis\nRedis 7")]
        Workers["Celery: maintenance, email + beat"]

        Nginx --> Landing
        Nginx --> Backend
        Landing -->|internal| Backend
        Backend --> DB
        Backend --> Redis
        Redis --> Workers
        Workers --> DB
    end

    subgraph Media["Media server: photo processing"]
        MediaWorkers["Celery: images, images-bulk, thumbnails"]
    end

    subgraph Tools["Load-test server: internal tools"]
        Admin["travingat-admin\nadmin.travingat.com"]
        Mon["Grafana, Prometheus, Loki,\nUptime Kuma"]
        CI["GitHub Actions runners"]
    end

    CF -->|tunnel on main| Nginx
    CF -->|tunnel on load-test| Admin
    CF -->|tunnel on load-test| Mon
    Vercel -->|API calls| CF
    MediaWorkers -->|WireGuard| DB
    MediaWorkers -->|WireGuard| Redis
    Admin -->|WireGuard| Backend
    Mon -->|WireGuard: metrics, logs| Main
    Backend --> R2[("Cloudflare R2\ntravingat")]
    MediaWorkers --> R2
    Workers -->|hourly pg_dump| R2B[("Cloudflare R2\ntravingat-db-backups")]
```

`travingat.com` itself is the Framer marketing site. A Cloudflare Worker sends Framer's own routes to Framer and redirects any other path (a username) to `app.travingat.com/<username>`.

---

## 2. Services and repositories

| Repository | Serves | Hosted on | Stack | Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| `travingat-landing` | `app.travingat.com` | Main server | Next.js 16.4, React 19.2, TypeScript 5.9, Tailwind 4 | Public creator profiles, Explorer Cards, Get Featured application and profile builder |
| `travingat-admin` | `admin.travingat.com` | Load-test server | Next.js 16.4, React 19.2, TypeScript 5.9, Tailwind 4 | Profile review, Get Featured approvals, profile editor, waitlist, users, recycle bin |
| `devportal` | `devportal.travingat.com` | Vercel | Next.js 16.4, React 19.3, Tailwind 4, Mermaid 12 | Media Engine dashboards, service-cost tracking, these docs |
| `backend` | `api.travingat.com` | Main server (photo processing on the media server) | Python 3.11, Django 4.2.30, DRF 3.16, Daphne 4.2, Channels 4.3 | All APIs and business rules, WebSockets, Celery jobs, media processing, backups |

**Deploys.** A push to `main` deploys each app:
- **Backend:** GitHub Actions runs `ruff`, `manage.py check` and the Django test suite (against a throwaway Postgres service), then SSHes to the VPS, resets to `origin/main` and rebuilds the containers. Migrations run when the container starts.
- **Landing:** GitHub Actions typechecks and builds, then deploys to the main server.
- **Admin:** GitHub Actions typechecks and builds, then copies the commit to the load-test server with rsync (that server has no GitHub access) and rebuilds the container there.
- **Devportal:** Vercel builds and deploys it from GitHub.

---

## 3. Servers and containers

Three servers since 2026-12-17, joined by WireGuard (main `10.8.0.1`, media `10.8.0.2`, load-test `10.8.0.3`). Main keeps only the public app; internal tools moved off it.

**Main server** (the public app):

| Container | Role | Resource limit |
| :--- | :--- | :--- |
| `travingat-backend` | Django API (gunicorn, 6 Uvicorn workers, port 8000); also published on `10.8.0.1:8000` for the load-test server | none set |
| `travingat-db` | PostgreSQL 18 Alpine, volume `postgres_data`; also on `10.8.0.1:5432` for the media server | 3 CPU, 4096 MB; first in line for CPU |
| `travingat-redis` | Redis 7: Celery broker, Channels layer, cache. Password, AOF on volume `redis_data`, `maxmemory 1gb` with `noeviction` (writes fail when full, nothing is dropped); also on `10.8.0.1:6379` for the media server | none set; first in line for CPU |
| `travingat-celery-maintenance` | Worker for the `maintenance` queue, 2 processes | 1 CPU; last in line for CPU |
| `travingat-celery-email` | Worker for the `email` queue (sign-in codes), 2 processes | 0.5 CPU, 512 MB |
| `travingat-celery-beat` | Schedules the periodic jobs | none set; last in line for CPU |
| `nginx-proxy` | Routes `api.` and `app.travingat.com` to containers by `VIRTUAL_HOST`; reached only through the Cloudflare tunnel | none set |
| `travingat-landing`, `travingat-landing-2`, `travingat-landing-3` | Next.js landing (port 3000), three copies | 1.5 CPU, 1536 MB each |
| exporters, `travingat-promtail` | node, cAdvisor, Postgres and Redis exporters on `10.8.0.1` (scraped from the load-test server); Promtail ships every container's logs to Loki there | small |

**Media server:** the `images`, `images-bulk` and `thumbnails` workers (`docker-compose.media.yml`), reaching Postgres and Redis over WireGuard. The image and thumbnail workers on main run at 0 (`MEDIA_SERVER=remote`).

**Load-test server** (internal tools; renewed 2026-12-17):

| Container | Role |
| :--- | :--- |
| `travingat-admin` | Admin dashboard on `127.0.0.1:3000`, calling the API at `http://10.8.0.1:8000` |
| `travingat-grafana`, `travingat-prometheus`, `travingat-loki`, `travingat-uptime-kuma` | Monitoring (`backend/monitoring/docker-compose.tools.yml`), Grafana on `127.0.0.1:3030`, Kuma on `127.0.0.1:3002`, Loki also on `10.8.0.3:3100` for main's Promtail |
| GitHub Actions runners | CI for all repos (label `travingat-ci`), and the load generator during load tests |

Its own `cloudflared` tunnel serves `admin.`, `grafana.` and `status.travingat.com`. Main's firewall (`travingat-edge-firewall`, chain `TRAVINGAT-TOOLS`) lets this server open only the API and exporter ports on main, never Postgres, Redis or SSH, because it also runs CI jobs.

There is no worker for the `videos` queue in production. That is fine while video upload is disabled in the product, but a `videos` worker must be added before video is switched on.

---

## 4. Database and backups

- **Engine:** PostgreSQL 18 (`postgres:18-alpine`), database `travingat_prod`, private to the Docker network.
- **Connections:** persistent connections (`conn_max_age=600`); queries are wrapped by `django_prometheus` for metrics.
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
- **Before risky changes:** take a manual dump on the VPS as well:
  ```bash
  docker exec travingat-db pg_dump -U travingat_user -Fc travingat_prod > ~/backups/<name>.dump
  ```

---

## 5. Storage buckets

| Bucket | Contents | Access |
| :--- | :--- | :--- |
| `travingat` | All production photos: avatars, covers, country and collection photos, card photos, optimised variants | Public through `cdn.travingat.com` |
| `travingat-assets` | Uploads made in the devportal Media Portal sandbox | Kept permanently; the 5-minute cleanup only purges legacy uploads that still have an expiry |
| `travingat-db-backups` | Database snapshots | Private |

Browsers upload straight to R2 with presigned URLs, so files never pass through the web servers. See [Media Engine](/tech-docs/Media-Engine) for what happens next.

---

## 6. Scheduled jobs

| Job | Schedule | Purpose |
| :--- | :--- | :--- |
| `cleanup_raw_media_task` | hourly | Deletes raw uploads older than 24 hours once processed |
| `backup_db_to_r2_task` | hourly | Database backup (above) |
| `scan_unoptimized_media_task` | every 2 hours | Finds profile and card photos not yet optimised and queues them |
| `scan_missing_thumbnails_task` | nightly, 04:00 | Queues 720p thumbnails that are missing |
| `devportal.reconcile_user_storage` | nightly, 03:00 | Checks per-user storage counters against R2 (dry run) |
| `devportal.cleanup_expired_images` | every 5 minutes | Purges legacy sandbox uploads past their expiry |
| `scan_orphans_task` | nightly, 05:00 | Scans R2 for unreferenced files and caches the result for the Orphans tab (report only, deletes nothing) |
| `purge_recycle_bin_task` | nightly, 02:00 | Permanently deletes users, profiles and waitlist entries in the recycle bin for more than 30 days |
| `purge_stale_sessions_task` | nightly, 02:30 | Deletes creator sign-in sessions unused for 14 days (they no longer sign anyone in anyway) |

---

## 7. Security and networking

**Edge**
- Cloudflare terminates SSL for every `*.travingat.com` host and passes WebSockets through on `api.travingat.com`.
- Only port 80 is open on the VPS. PostgreSQL (5432), Redis (6379) and the API (8000) are reachable only inside `travingat-net`.
- Cloudflare blocks requests that use default scripting User-Agents (for example `Python-urllib`). Server-to-server calls must send their own User-Agent. The backend's landing revalidation call does.

**Cookies and sessions**
- Creator login: one-time email code, then JWT `access_token` (24 hours) and `refresh_token` (14 days) cookies (`HttpOnly`, `SameSite=Lax`), both tied to one server-side session per device. Each refresh starts a new 14 days, so someone who visits at least every two weeks stays signed in. When the access cookie has lapsed, the next API call signs in from the refresh cookie and gets new cookies (backend `users/authentication.py`); a page render does the same through landing's proxy (`src/lib/session-refresh.ts`). Signing out, disabling the account or 14 days unused ends the session and refreshing with it.
- The waitlist sign-up and the code request carry a Cloudflare Turnstile token when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set (most people see nothing; the checkbox only appears when Cloudflare asks). The API checks it when `TURNSTILE_SECRET` is set and only refuses with `TURNSTILE_ENFORCE=true`.
- Which account a link continues as is one rule across the product (landing `src/lib/auth-session.ts`):

  | Scenario | Behaviour |
  | :--- | :--- |
  | Generic button (marketing site, "Create explorer card"), nobody signed in | Ask for the email, verify with a one-time code |
  | Generic button, someone signed in | Continue as them; the Explorer Card create and edit screens show **Not you?** next to the email |
  | Link emailed to one person, nobody signed in | A valid link signs that email in by itself (one use); otherwise a code |
  | Link emailed to one person, that email signed in | Continue; the link is left unused |
  | Link emailed to one person, a different email signed in | That session is ended on the server and every copy of its cookies expired, then as above. A Get Featured link asks the invited email for a code instead (the link stays unused) |
  | **Not you?** | Ends the session (`POST /auth/signout` on the landing app) and goes to `travingat.com/explorer-card` to start again |
  | Link used, expired or unknown | Signed out; the link's email verifies with a code, prefilled (unknown link: plain sign-in) |

  The person-specific links are the waitlist "Confirm my spot" link (`/waitlist/confirm`, which only ever ends a different account's session and never signs anyone in: confirming a spot is not a login) and every sign-in link the backend issues with `users/magic_links.issue_magic_link` (`/auth/link?token=…`): the Get Featured approval email, "changes requested", "Your Explorer Card is Ready" (**Edit** and **Apply to get featured**), **Create your explorer card** in the welcome and "profile submitted" emails, and **Apply Again** in "application not selected". Any email button that opens a page about the recipient's own account uses one of these; only buttons to public pages (a published card or profile) are plain links. "Create your explorer card" still ends on `travingat.com/explorer-card`, now signed in as the recipient, so that page's button continues as them. Sending a newer link of the same purpose marks older ones used (not deleted), so an older email's button still asks its own address for a code. Each token (`MagicLinkToken`) has a `purpose` that picks the destination from a fixed list in the landing app, so a link never carries its own redirect. Older approval emails link to `/get-featured/auth`, which runs the same handler. Pages never decide this themselves: a page can't set cookies, so the link's route handler has already made the session the right one by the time a page reads it.
- Admin and devportal login: a 6-digit code emailed to an active admin account (backend `admins` app; no passwords), then an `admin_session` cookie (`HttpOnly`, `SameSite=Lax`, 7 days; Cloudflare Access in front of admin and devportal asks for its own PIN every 24 hours). The cookie holds a random token matched against a server-side session, so signing out or disabling the account ends it at once. Super admins are only created with `manage.py create_superadmin`.
- Django's own session and CSRF cookies: `SameSite=Strict`, `Secure` in production.

**CORS:** the production origins only (`travingat.com`, `www`, `app`, `admin`, `devportal`); localhost only when `DEBUG` is on, and any other origin through `CORS_EXTRA_ORIGINS`.

**Headers:** the API, landing and admin send HSTS (1 day for now, a year once settled), `nosniff` and a referrer policy; the API and admin refuse to be shown in a frame. Landing and admin also send a Content-Security-Policy in report-only mode: browsers block nothing but report what they would have blocked to `POST /api/csp-report`, logged as `csp_violation` (see the Runbook).

**CI checks:** besides the tests, every repo's workflow runs a `security` job: known-vulnerable packages (`pip-audit`, `bun audit`) and committed secrets over the whole git history (`gitleaks`). It reports without holding the deploy for now.

**Rate limits (per DRF throttle)**

| Throttle | Limit |
| :--- | :--- |
| Admin sign-in code request | 20 / hour per IP, 10 / hour per email |
| Admin sign-in code verify | 30 / hour per IP, 20 / hour per email (and 5 wrong tries per code) |
| OTP request | 30 / hour per IP, 5 / hour per email (a warning goes to Sentry at 300 codes an hour site-wide) |
| OTP verify | 60 / hour per IP, 20 / hour per email, 5 wrong tries per code, and 20 wrong codes a day per email and network (then locked for an hour) |
| Get Featured status check | 60 / hour per IP |
| Waitlist sign-up | 40 / hour per IP |
| Email links (`verify-magic-link`, `magic-link-info`, `waitlist/confirm`, `waitlist/confirm-info`) | 30 / minute per IP |
| Username check (`check-handle`) | 120 / minute per IP |
| Profile list | 60 / minute per IP |
| Public profile read | 120 / minute per IP (landing's own cached fetches are not counted) |
| Profile save (`POST`, `PUT`, `PATCH`; the Get Featured builder autosaves with `POST`) | 60 / minute per user |
| Get Featured application | 5 / hour per user |
| `attach-dimensions`, `heal-image` | 60 / minute per IP |
| Link check (`check-link`, the Get Featured form and admin's featured requests; moved from the Next apps to Django on 2026-12-14) | 20 / minute per user or admin |
| Explorer Card create | 300 / hour per IP, 60 / hour per email |
| Explorer Card read | 60 / minute per IP |
| Explorer Card update | 30 / minute per user |
| Upload presign | 2,500 / hour per user; 60 / day for a user not yet approved for Get Featured; 5,000 / hour per admin account |
| Media Engine optimize | 1,000 / hour per user; 5,000 / hour per admin account |
| Everything else (backstop) | 300 / minute per IP signed out, 600 / minute per user or admin; never counts health checks, `/metrics`, devportal's server token, or our own containers' calls |
| Waitlist confirmation email | 1 per 2 minutes and 3 a day per address (the sign-up still succeeds) |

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

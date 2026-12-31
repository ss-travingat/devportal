---
title: Media Engine — Processing Pipeline
description: How every photo uploaded to Travingat becomes a small, web-ready AVIF with a thumbnail and blurhash — ingestion paths, data model, encoding settings, where it runs, queues, scheduled scans, job status and recovery.
category: Architecture
author: Travingat Engineering
updatedAt: 2027-01-01
---

# Media Engine — Processing Pipeline

The Media Engine turns uploaded media into compact, web-ready files. Photos become AVIF with a 720px thumbnail and a blurhash placeholder. Job progress is shown on devportal's **Media engine** page (`/media-engine`), which refreshes every few seconds. **Asset uploads** (`/media-portal`) stores pictures for our own sites and emails.

> **Video:** the backend can encode video (AV1 + Opus, WebM), but creators can only upload images today, and the `videos` worker (`travingat-media-video`) is defined but not started. Start it before video is switched on.

---

## 1. Where the code lives

| Backend app     | Role                                            | Key files                                                                                                                                |
| :-------------- | :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| `media_engine/` | The production pipeline                         | `models.py`, `tasks.py`, `views.py`, `consumers.py`, `services/image_processor.py`, `services/video_processor.py`, `services/storage.py` |
| `devportal/`    | Asset uploads and storage accounting | `models.py` (`DevportalImageUpload`, `UserStorage`, `ServiceSubscription`), `views.py`, `tasks.py`, `services.py`                        |

Queue routing (`CELERY_TASK_ROUTES`) and the schedule (`CELERY_BEAT_SCHEDULE`) are in `core/settings.py`; the Celery app is `core/celery.py`.

---

## 1a. Where it runs

Since 2026-12-16 the photo work runs on its own **media server** (8 vCPU, 24 GB), not on the main server. It runs the same code and Docker image (`docker-compose.media.yml`), but only the photo workers: no API, database or web traffic. Queueing still happens on main. The API puts jobs in main's Redis, the media server's workers pick them up over WireGuard, read and write Postgres over WireGuard, and move files to and from R2 directly.

```mermaid
flowchart LR
    Browser["Browser"]
    R2[("Cloudflare R2")]

    subgraph Main["Main server · 10.8.0.1"]
        API["travingat-backend"]
        Redis[("Redis\nqueues: images,\nimages-bulk, thumbnails")]
        DB[("Postgres\nMediaAsset, MediaJob")]
        Maint["celery-maintenance\n2-hourly and nightly scans"]
    end

    subgraph Media["Media server · 10.8.0.2 · cores 1-7"]
        IMG["media-image\n28 slots, new uploads"]
        BULK["media-image-bulk\n4 slots, backfill"]
        TH["media-thumbnail\n2 slots"]
    end

    Dash["devportal dashboard\npolls every 3-6 s"]

    Browser -->|"1. upload"| R2
    Browser -->|"2. optimize"| API
    API -->|"3. queue"| Redis
    Maint -->|"backfill"| Redis
    API --> DB
    Redis ==>|"4. WireGuard"| Media
    Media ==>|"job status, WireGuard"| DB
    Media <-->|"5. download, encode,\nupload .avif"| R2
    Dash -->|"via api.travingat.com"| API
```

- **Which server processes photos** is set by `MEDIA_SERVER` in main's `.env.prod`: `remote` (live) means only the media server does. If it is lost, set `shared` and redeploy, and main's own workers take over at about 50 photos a minute.
- **Job logs say where a job ran:** workers on the media server are named `@media`, main's are `@main`.
- The servers, network and firewalls are described in [Servers & Network](/tech-docs/Servers-and-Network).

### Testing on the dev server

The dev server (see [Servers & Network](/tech-docs/Servers-and-Network#12-dev-server)) runs the same pipeline on a small scale: one worker, `worker-media-dev`, takes the `images`, `images-bulk`, `thumbnails` and `videos` queues (2 slots, 1.5 CPU, 2 GB). Files go to the R2 bucket `travingat-dev`, never to `travingat`.

**Production / Dev switch in devportal.** The Media engine, Asset uploads and file pages have a switch at the top. A line under it always names the server in use. Set to **Dev**, these pages read and change the dev server's media instead of production's: the queue, library, recycle bin, scans, speed test, test upload, storage cleanup and asset uploads. Every question before a delete names the server too.

```mermaid
flowchart LR
    Page["Media Engine page\nswitch = Dev"]
    Route["devportal API route\n(Vercel)"]
    Prod["api.travingat.com"]
    Dev["dev-api.travingat.com"]

    Page -->|"cookie devportal_media_env=dev"| Route
    Route -->|"1. is your production\nsign-in valid?"| Prod
    Route -->|"2. media call,\ndev service token,\nno production cookie"| Dev
```

- The choice is kept in the cookie `devportal_media_env` (`prod` or `dev`), so it survives reloads and applies to every tab.
- Only these backend paths can go to dev: `/api/media`, `/api/internal/devportal/media`, `/api/profiles/orphans`, `/api/upload/presign` (`DEV_SWITCHABLE_PATHS` in `devportal/src/lib/media-env.ts`). Anything else, including sign-in and Service Payments, always goes to production.
- Calls to dev carry `DEV_DEVPORTAL_API_TOKEN` (a Vercel setting, equal to the dev server's `DEVPORTAL_API_TOKEN`) and never your production session. Without that setting, the Dev side returns 503.

**Test upload.** The Media Engine's test upload sends the file straight from the browser to R2 (a presigned URL from `/api/upload/presign`), then asks `/api/media/remote` to process it, so files of any size work: Vercel limits a request passing through it to 4.5 MB. On the Dev side the file lands in `travingat-dev`.

---

## 2. Three ways in, one pipeline

```mermaid
flowchart TD
    subgraph P1["1. Direct upload (internal tools)"]
        A1["File POSTed to the API"] --> A2["Stored, then image or video task queued"]
    end
    subgraph P2["2. Remote optimisation (creator photos)"]
        B1["Photo already in R2\n(uploaded by the browser)"] --> B2["API action or scheduled scan"]
        B2 --> B3["MediaAsset created"] --> B4["process_remote_media_task"]
        B4 --> B5["Download, encode,\nupload .avif, remove original"]
    end
    subgraph P3["3. Asset uploads"]
        C1["Presigned PUT to\ntravingat-assets"] --> C2["Browser uploads to R2"] --> C3["Process request"] --> C4["DevportalImageUpload"]
    end
    A2 --> Q["Celery queues"]
    B4 --> Q
    C3 --> Q
```

- **Remote optimisation** is the main path for creators. Photos for profiles, country folders, collections and Explorer Cards are uploaded straight from the browser to R2. The upload screens then call `POST /api/media-engine/optimize`, and submitting an Explorer Card queues its two photos. The 2-hourly scan catches anything missed. The optimised file replaces the original.
- **Direct upload** is used by internal tooling that posts a file to the API.
- **Asset uploads** is a separate presign-and-process flow with its own bucket, so it never touches members' media. To test the pipeline itself, use the test upload on the Media engine page with the switch on Dev.

---

## 3. Data model

```mermaid
erDiagram
    users_user ||--o{ MediaAsset : uploads
    MediaAsset ||--o{ MediaVariant : produces
    MediaAsset ||--o{ MediaJob : processes
    MediaJob ||--o{ JobLog : records

    MediaAsset {
        uuid id PK
        uuid user_id FK "nullable"
        string original_filename
        string media_type "IMAGE or VIDEO"
        string status "UPLOADING, PROCESSING, DONE, ERROR"
        bigint original_size
        int original_width
        int original_height
        string blurhash
        string remote_key "R2 key, indexed"
        string source_key "HEIC original under sources/ (server safety net), nullable"
        json crop "crop applied to the source, 0-1 fractions, nullable"
        datetime deleted_at "recycle bin"
        text delete_reason
    }
    MediaVariant {
        uuid id PK
        uuid media_id FK
        string variant_type "OPTIMIZED or THUMBNAIL_720, unique per asset"
        string storage_path
        bigint file_size
        int width
        int height
    }
    MediaJob {
        uuid id PK
        uuid media_id FK
        string job_type "IMAGE, VIDEO, THUMBNAIL processing or RAW_CLEANUP"
        string status "PENDING, PROCESSING, SUCCESS, FAILURE, RETRYING"
        int attempts
        text error_message
    }
    JobLog {
        uuid id PK
        uuid job_id FK
        string stage
        text message
        datetime timestamp
    }
```

- **Soft delete:** the default `MediaAsset` manager hides deleted assets, and `all_objects` includes them.
- **Variants:** each asset has at most one `OPTIMIZED` variant and one `THUMBNAIL_720`.
- **One copy per file (since 2026-12-19):** a published photo's variants point at its public files, `<upload key>.avif` and `thumbnails/<upload key>_720.avif`, and those are the only copies. Until then a working copy of each was also kept under `optimized/<id>/` and `thumbnails/<id>/`: identical bytes, 62% of the bucket. `python manage.py dedupe_media_copies` (dry run; `--apply` to act) handles older photos, only for active records whose files are over 48 hours old and that no row links to directly: it points variants at their public files and deletes a working copy with exactly the same bytes; restores a missing public file from the working copy when a page uses the photo; and deletes leftovers no variant names (old 144 px thumbnails, and copies old reruns saved under a new name, once the public photo exists and is in use). A public file that differs from its working copy is left alone: it was usually replaced later. Local stacks without R2 still keep working copies.
- **Status updates:** the dashboard polls the API for job status (§6). Every `MediaJob` and `JobLog` save is also broadcast over Channels, though nothing listens to it today.
- **Links into profiles:** profile and card photos are stored as URLs, not foreign keys. An asset is matched to them by its `remote_key`. See [Data Model](/tech-docs/Data-Model).

---

## 4. Encoding

### Images (libvips → AVIF)

- **Resize:** fit within 1920×1080, never upscaled.
- **Encoder effort:** AVIF effort 2 (`AVIF_EFFORT`), about a third less encode CPU than effort 3 (measured 2026-12-16).
- **Quality ladder:** decreasing quality is tried until the output is under the size budget (2 MB by default).
- **Profile media:** avatars, covers and profile images use a fixed high quality instead of the ladder.
- **Small files:** images under 250 KB skip resizing but are still converted to AVIF.
- **Thumbnail:** one 720px AVIF (`THUMBNAIL_720`).
- **Blurhash:** generated for every image. It is copied onto the matching profile image rows when a profile's media is linked.

### Video (ffmpeg → WebM)

AV1 (libsvtav1) and Opus, capped at 1920×1080. Files under 2 MB are stored as-is, and an encode that would come out larger than the original is discarded. (Not enabled for creators; see the note at the top.)

### Limits (environment-configurable)

| Setting                      | Default                                                    |
| :--------------------------- | :--------------------------------------------------------- |
| Max image upload             | 25 MB (the product's upload screens limit photos to 20 MB) |
| Max video upload             | 500 MB                                                     |
| Max optimised image          | 2 MB                                                       |
| Max optimised video          | 50 MB                                                      |
| Image optimisation threshold | 250 KB                                                     |
| Video optimisation threshold | 2 MB                                                       |
| Raw file retention           | 24 hours                                                   |

### HEIC photos (iPhones, some Android phones)

Chrome, Edge and Firefox can't display HEIC. So since 2026-12-16 **the HEIC never leaves the device**: the browser turns it into a JPEG as soon as it's picked, and from then on it's a JPEG like any other photo. It's shown in the crop modal and the tiles, uploaded under the photo's final `.avif` name, and replaced there by the media engine's AVIF. Every browser can show the photo at that address until the AVIF lands, and the engine gets the same file type from every device.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as Browser
    participant API as Backend
    participant R2 as Cloudflare R2
    participant W as Media worker
    User->>App: Picks a HEIC photo
    App->>App: Detects HEIC from the file's bytes
    App->>App: Converts it to JPEG (2048 px max, 92%, P3 to sRGB)
    User->>App: Crops it like any photo
    App->>API: Presign the photo's .avif key
    App->>R2: Upload the JPEG to that key (as image/jpeg)
    App->>API: Optimize
    API->>W: Job on the images queue
    W->>R2: AVIF overwrites the JPEG at the same key
```

- **Where it works:** every photo picker that takes HEIC: the Explorer Card form; every Get Featured step (profile and cover, about photos, country photos, collections); and the admin profile editor.
- **How it's detected:** from the file's bytes (the HEIF `ftyp` brands), not its MIME type or file name. AVIF shares the container and is left alone.
- **The conversion:**
  - **Decoding:** Safari decodes HEIC itself. Other browsers lazy-load `heic-to` (libheif in WebAssembly, LGPL-3.0, about 3 MB, run in a worker), which is only downloaded when someone picks a HEIC.
  - **Size and quality:** it's capped at 2048 px on the longest side, more than the engine's largest output (1920×1080), and saved at 92%, since this JPEG is what the AVIF is made from.
  - **Colour:** P3 colours are converted to sRGB. P3 is recognised from the colour profile's primaries, not its name (Apple calls it "Display P3", Samsung "DCI-P3 D65"), and the colour box is found wherever it sits in the file (Samsung puts it at the end).
  - **Timing:** in Chrome on an M-series Mac, a 12 MP photo takes about 1 s and a 50 MP Samsung photo about 3 s. Slow phones take longer. The picker shows the photo as preparing until it's ready.
- **Limits:** a HEIC is held to the same 20 MB as other photos.
- **Where the code lives:** `landing/src/lib/heic.ts`, `heic-preview.ts` and `use-heic-preparing.ts`, with copies in `travingat-admin/src/lib/` (keep the two in step).

**Server safety net.** The backend still accepts a HEIC upload itself: presign with `purpose: "source"` puts it under `sources/<prefix>/<uuid>.heic`, and an optimize call with `sourceKey` (and an optional `crop`) makes the AVIF from it (`ImageProcessor.prepare_source`, `MediaAsset.source_key` / `crop`). That path applies the photo's rotation, converts to sRGB and drops EXIF, XMP and IPTC data (often GPS) before encoding. The current apps don't use it. The hourly raw-media cleanup still removes leftover `sources/` files older than 24 hours.

**No location in published photos.** Every photo and thumbnail is encoded with only its colour profile (`ImageProcessor.KEEP`): no EXIF, XMP or IPTC. Until 31 Dec 2026 an ordinary JPEG, PNG or WebP kept its own, GPS included. `manage.py strip_photo_locations` counts the published files that still have it, and with `--apply` blanks it inside the file without encoding the picture again.

---

## 5. Queues and retries

| Queue         | Handles                                                                                                                                                                             | Production worker                                               | Server |
| :------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- | :----- |
| `images`      | New uploads: image processing, remote processing, reprocessing                                                                                                                      | `travingat-media-image` (28 processes, 7 CPU)                   | media  |
| `images-bulk` | Backfill: the 2-hourly unoptimised scan, the nightly thumbnail scan, admin's "retry all", so a rescan never delays a new upload                                                     | `travingat-media-image-bulk` (4 processes, 1 CPU, low priority) | media  |
| `thumbnails`  | Thumbnail generation                                                                                                                                                                | `travingat-media-thumbnail` (2 processes)                       | media  |
| `videos`      | Video processing                                                                                                                                                                    | `travingat-media-video`, **not started**                        | media  |
| `maintenance` | Raw cleanup, scans, restore, stuck-job requeue, database backup, storage reconciliation, asset upload cleanup                                                                            | `travingat-celery-maintenance` (2 processes)                    | main   |
| `email`       | Sign-in codes (OTP and admin), review emails, "profile submitted", the waitlist confirmation and "Explorer Card is ready", kept apart so a long maintenance job never delays a code | `travingat-celery-email` (2 processes)                          | main   |

Main still has `travingat-celery-image` (reads `images` and `images-bulk`) and `travingat-celery-thumbnail`, at 0 copies while `MEDIA_SERVER=remote`.

**Retries:** up to 3 attempts, after about 30 seconds, 2 minutes and 8 minutes, on the same `MediaJob`. Jobs are acknowledged only once finished (`acks_late`), so a job cut off by a deploy or a crashed server goes back to the queue, and `requeue_stuck_jobs_task` (every 15 minutes) requeues jobs with no progress for an hour, at most twice. Two cases are not retried:

- a corrupt or unreadable source is moved to the recycle bin;
- a source that is missing from R2 is marked as such.

```mermaid
sequenceDiagram
    autonumber
    participant Trigger as Upload path
    participant Redis as Redis (main)
    participant Worker as Media worker (media server)
    participant R2 as Cloudflare R2
    participant DB as PostgreSQL (main)
    actor Dash as Media Engine dashboard

    Trigger->>Redis: queue job
    Redis->>Worker: worker picks it up over WireGuard
    Worker->>DB: MediaJob PROCESSING (over WireGuard)
    Dash->>DB: polls through the API every 3-6 s
    Worker->>R2: download source
    Worker->>Worker: encode (libvips / ffmpeg)
    Worker->>R2: upload optimised + thumbnail
    Worker->>DB: MediaJob SUCCESS, JobLog rows
    Dash->>DB: next poll shows it done
```

---

## 6. Reliability and job status

- **Statuses:** an asset goes `UPLOADING → PROCESSING → DONE | ERROR`; a job goes `PENDING → PROCESSING → SUCCESS | FAILURE | RETRYING`, with an attempt count and a log per job.
- **Idempotent:** a job checks for an existing variant first, so re-running it never processes the same file twice.
- **Stale jobs:** jobs stuck in `PROCESSING` for over 30 minutes can be fixed with **Fix stuck jobs** in the queue's menu. They're marked done if the output exists, otherwise failed with a reason.
- **Live updates:** the Media engine page polls the API. With **Live updates** on (the default) the numbers refresh every 5 s and the queue every 3 s while jobs are processing (6 s otherwise). Turned off, nothing refreshes by itself.
- **WebSocket (unused):** the backend also broadcasts every `MediaJob` and `JobLog` save to the `media_jobs_updates` Channels group, served at `wss://api.travingat.com/ws/media-jobs/` (internal network or a signed admin session only). No app connects to it today: devportal polls instead. Each broadcast goes through Redis, including the ones from the media server.

---

## 7. Scheduled jobs

| Job                    | Schedule        | Purpose                                                                                                                                                                                                                                                                                       |
| :--------------------- | :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raw media cleanup      | hourly          | Removes processed raw uploads, and HEIC originals left under `sources/`, older than 24 hours                                                                                                                                                                                                  |
| Unoptimised media scan | every 2 hours   | Queues any profile, collection or card photo that isn't AVIF yet                                                                                                                                                                                                                              |
| Missing thumbnail scan | nightly, 04:00  | Queues 720px thumbnails for optimised images that lack one. Pages don't wait for it: when a photo's thumbnail is missing, the page shows the full photo and calls `POST /api/request-thumbnail`, which queues that one thumbnail at once (photos in use only, at most once an hour per photo) |
| Storage reconciliation | nightly, 03:00  | Compares per-user storage counters with R2 (dry run)                                                                                                                                                                                                                                          |
| Asset upload cleanup   | every 5 minutes | Purges old asset uploads that still have an expiry; current ones are kept permanently                                                                                                                                                                                                         |
| Orphan scan            | nightly, 05:00  | Refreshes the cached R2 orphan list (report only)                                                                                                                                                                                                                                             |
| Database backup        | hourly          | See [Architecture](/tech-docs/Techstack)                                                                                                                                                                                                                                                      |

---

## 8. Delete, restore and storage accounting

```mermaid
flowchart LR
    Asset["MediaAsset"] -->|soft delete| Bin["Recycle bin\n(hidden from normal views)"]
    Bin -->|restore| Asset
    Bin -->|permanent delete| Purge["Row deleted, then its working\nfiles removed from R2"]
    Asset -.->|delete / restore / processed| Counter["UserStorage counters"]
```

- **Soft delete and restore** are instant and keep the files.
- **Permanent delete** deletes the row, then its working files (`raw/`, `optimized/`, `thumbnails/` under the asset's id) from R2; the nightly sweep catches any it missed. The public photo and thumbnail are not deleted with it: profiles and cards may still show them, and the orphan cleanup removes them once nothing names them.
- **A deleted account** is the exception: `services/account_photos.py` lists every photo its account, card, profiles and uploads name, before the rows go. After the commit, `delete_account_photos_task` deletes the public files, thumbnails and Cloudflare's copies, except photos something else still shows or a report is holding. The list waits in an `ACCOUNT_PHOTOS_DELETED` row of `media_engine_usageevent`, so the nightly sweep finishes a task that was lost.
- **Storage counters:** `devportal_userstorage` keeps per-user byte counts. They're updated on delete, restore and successful processing, and reconciled nightly.

> **Orphan cleanup:** the orphan scanner (Profiles → Orphans in admin, and **Storage cleanup** on devportal's Media engine page) lists R2 objects that no profile, card or user references. Its delete **permanently** removes them from R2, so check the list first. Photos of soft-deleted profiles and users count as referenced. Files younger than 24 hours are never listed, and the delete re-checks every key against the database, skipping any that became referenced since the scan. Each delete run records who ran it (the signed-in admin's email, or "service token" when devportal called without an admin session), their IP and every key it deleted, in one `ORPHAN_CLEANUP_RUN` row of `media_engine_usageevent`, and logs a WARNING line naming the admin (since 2026-12-14; the cleanup of 2026-12-08 left no record of who ran it). The **Scan** button queues the scan on the maintenance worker and waits for the result; the list otherwise comes from the nightly scan (cached for 24 hours).

---

## 9. Package versions (backend)

| Package                   | Version           |
| :------------------------ | :---------------- |
| Django                    | 5.2.20            |
| djangorestframework       | 3.18.2            |
| Celery                    | ≥ 5.3.4           |
| pyvips                    | ≥ 2.2.3           |
| Pillow                    | ≥ 10.1.0          |
| blurhash-python           | 1.2.2             |
| channels / channels_redis | 4.3.2 / 4.3.0     |
| gunicorn / uvicorn (production server)                    | 23.0.0 / 0.39.0             |
| boto3 / django-storages   | 1.34.0 / ≥ 1.14.2 |

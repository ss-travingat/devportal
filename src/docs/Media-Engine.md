---
title: Media Engine — Processing Pipeline
description: How every photo uploaded to Travingat becomes a small, web-ready AVIF with a thumbnail and blurhash — ingestion paths, data model, encoding settings, queues, scheduled scans, live status and recovery.
category: Architecture
author: Travingat Engineering
updatedAt: 2026-12-19
---

# Media Engine — Processing Pipeline

The Media Engine turns uploaded media into compact, web-ready files. Photos become AVIF with a 720px thumbnail and a blurhash placeholder. Job progress is shown live on the devportal **Media Engine** dashboard (`/media-engine`), and the **Media Portal** (`/media-portal`) is a sandbox for testing the pipeline.

> **Video:** the backend can encode video (AV1 + Opus, WebM), but creators can only upload images today, and production has no worker for the `videos` queue. Add one before video is switched on.

---

## 1. Where the code lives

| Backend app | Role | Key files |
| :--- | :--- | :--- |
| `media_engine/` | The production pipeline | `models.py`, `tasks.py`, `views.py`, `consumers.py`, `services/image_processor.py`, `services/video_processor.py`, `services/storage.py` |
| `devportal/` | The Media Portal sandbox and storage accounting | `models.py` (`DevportalImageUpload`, `UserStorage`, `ServiceSubscription`), `views.py`, `tasks.py`, `services.py` |

Queue routing (`CELERY_TASK_ROUTES`) and the schedule (`CELERY_BEAT_SCHEDULE`) are in `core/settings.py`; the Celery app is `core/celery.py`.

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
    subgraph P3["3. Media Portal sandbox"]
        C1["Presigned PUT to\ntravingat-assets"] --> C2["Browser uploads to R2"] --> C3["Process request"] --> C4["DevportalImageUpload"]
    end
    A2 --> Q["Celery queues"]
    B4 --> Q
    C3 --> Q
```

- **Remote optimisation** is the main path for creators. Photos for profiles, country folders, collections and Explorer Cards are uploaded straight from the browser to R2. The upload screens then call `POST /api/media-engine/optimize`, and submitting an Explorer Card queues its two photos. The 2-hourly scan catches anything missed. The optimised file replaces the original.
- **Direct upload** is used by internal tooling that posts a file to the API.
- **The Media Portal** is a separate presign-and-process flow, so the pipeline can be tested without touching production media.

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
        string source_key "HEIC original under sources/, nullable"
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
- **Live updates:** every `MediaJob` and `JobLog` save is broadcast over WebSockets (§6).
- **Links into profiles:** profile and card photos are stored as URLs, not foreign keys. An asset is matched to them by its `remote_key`. See [Data Model](/tech-docs/Data-Model).

---

## 4. Encoding

### Images (libvips → AVIF)

- **Resize:** fit within 1920×1080, never upscaled.
- **Quality ladder:** decreasing quality is tried until the output is under the size budget (2 MB by default).
- **Profile media:** avatars, covers and profile images use a fixed high quality instead of the ladder.
- **Small files:** images under 250 KB skip resizing but are still converted to AVIF.
- **Thumbnail:** one 720px AVIF (`THUMBNAIL_720`).
- **Blurhash:** generated for every image. It is copied onto the matching profile image rows when a profile's media is linked.

### Video (ffmpeg → WebM)

AV1 (libsvtav1) and Opus, capped at 1920×1080. Files under 2 MB are stored as-is, and an encode that would come out larger than the original is discarded. (Not enabled for creators; see the note at the top.)

### Limits (environment-configurable)

| Setting | Default |
| :--- | :--- |
| Max image upload | 25 MB (the product's upload screens limit photos to 20 MB) |
| Max video upload | 500 MB |
| Max optimised image | 2 MB |
| Max optimised video | 50 MB |
| Image optimisation threshold | 250 KB |
| Video optimisation threshold | 2 MB |
| Raw file retention | 24 hours |

### HEIC photos (profile and cover photos)

Chrome, Edge and Firefox can't display HEIC. For **profile and cover photos** (the Explorer Card form, the Get Featured profile step, and the admin profile editor's avatar and cover), the browser only makes a quick JPEG to crop on. The HEIC itself is uploaded unchanged, and the media engine makes the AVIF from it.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as Browser
    participant API as Backend
    participant R2 as Cloudflare R2
    User->>App: Picks a HEIC photo
    App->>API: Presign (purpose "source")
    App->>R2: Upload the original to sources/ (in the background)
    App->>App: Quick JPEG preview (2048 px, 80%)
    User->>App: Crops the preview, saves
    App->>R2: Upload the preview (or its crop) as the photo itself
    App->>API: Optimize with sourceKey (+ crop)
    API->>R2: AVIF made from the original overwrites the preview, then the original is deleted
```

- **How it's detected:** from the file's bytes, not its MIME type or file name.
- **The preview:**
  - **How it's made:** Safari decodes HEIC itself. Other browsers lazy-load `heic-to` (libheif in WebAssembly, LGPL-3.0, about 3 MB, run in a worker), which is only downloaded when someone picks a HEIC.
  - **Size and colour:** it's capped at 2048 px and saved at 80% quality, since it's only for cropping. P3 colours are converted for it. P3 is recognised from the colour profile's primaries, not its name (Apple calls it "Display P3", Samsung "DCI-P3 D65"), and the colour box is found wherever it sits in the file (Samsung puts it at the end).
  - **Timing:** in Chrome on an M-series Mac, a 12 MP photo takes about 1 s and a 50 MP Samsung photo about 3 s. Slow phones take longer.
- **The preview is temporary.** It sits at the photo's real key, so the photo shows everywhere straight away. Processing overwrites it with the AVIF, the same way the country and collection thumbnail previews work.
- **Cropping:** the crop is made on the preview, as for any photo.
  - **Get Featured and the admin editor** bake the crop into the photo. The optimize call also sends it as fractions of the photo (`crop: {x, y, width, height}`, each 0–1), and the server applies it to the original, so the result isn't limited to the preview's resolution.
  - **The Explorer Card** applies its crop when it's displayed, as before. Its two copies of each photo come from one uploaded original.
- **Orientation, colour and metadata on the server:**
  - It applies the photo's rotation and converts it to sRGB. That covers an embedded ICC profile (iPhone, Samsung) and an nclx Display P3 tag, which libvips would otherwise ignore.
  - It drops the photo's EXIF, XMP and IPTC data, which often includes GPS coordinates, before encoding.
  - This only applies to HEIC sources. Other uploads still go through unchanged.
- **Storage:** originals sit under `sources/<prefix>/<uuid>.heic` and are deleted once their AVIF is made. The hourly raw-media cleanup also deletes any older than 24 hours, which are photos picked and then cancelled, but never one a photo still waits on (its processing hasn't finished). If the original is already gone when processing runs, the preview is processed instead (logged as a warning, which says when its crop was lost).
- **Limits:** a HEIC is held to the same 20 MB as other photos.
- **Where the code lives:**
  - Browser: `landing/src/lib/heic.ts` and `heic-preview.ts`, with identical copies in `travingat-admin/src/lib/`.
  - Server: `PresignUploadAPIView` (the `purpose: "source"` branch) and `MediaEngineOptimizeAPIView` in `core/views.py`.
  - Processing: `ImageProcessor.prepare_source` in the backend, and `MediaAsset.source_key` / `crop`.

Other photo pickers (country, collection, about and bulk uploads) don't take HEIC yet.

---

## 5. Queues and retries

| Queue | Handles | Production worker |
| :--- | :--- | :--- |
| `images` | Image processing, remote processing, reprocessing | `travingat-celery-image` (2 processes) |
| `thumbnails` | Thumbnail generation | `travingat-celery-thumbnail` (2 processes) |
| `videos` | Video processing | **none** |
| `maintenance` | Raw cleanup, scans, restore, database backup, storage reconciliation, sandbox cleanup | `travingat-celery-maintenance` |
| `email` | Sign-in codes (OTP and admin), review emails, "profile submitted", the waitlist confirmation and "Explorer Card is ready", kept apart so a long maintenance job never delays a code | `travingat-celery-email` (2 processes) |

**Retries:** up to 3 attempts with exponential backoff. Two cases are not retried:
- a corrupt or unreadable source is moved to the recycle bin;
- a source that is missing from R2 is marked as such.

```mermaid
sequenceDiagram
    autonumber
    participant Trigger as Upload path
    participant Redis as Redis
    participant Worker as Celery worker
    participant R2 as Cloudflare R2
    participant DB as PostgreSQL
    participant WS as WebSocket
    actor Dash as Media Engine dashboard

    Trigger->>Redis: queue job
    Redis->>Worker: worker picks it up
    Worker->>DB: MediaJob PROCESSING
    DB-->>WS: broadcast
    WS-->>Dash: live status
    Worker->>R2: download source
    Worker->>Worker: encode (libvips / ffmpeg)
    Worker->>R2: upload optimised + thumbnail
    Worker->>DB: MediaJob SUCCESS, JobLog rows
    DB-->>WS: broadcast
    WS-->>Dash: done
```

---

## 6. Reliability and live status

- **Statuses:** an asset goes `UPLOADING → PROCESSING → DONE | ERROR`; a job goes `PENDING → PROCESSING → SUCCESS | FAILURE | RETRYING`, with an attempt count and a log per job.
- **Idempotent:** a job checks for an existing variant first, so re-running it never processes the same file twice.
- **Stale jobs:** jobs stuck in `PROCESSING` for over 30 minutes can be reconciled from the dashboard. They're marked done if the output exists, otherwise failed with a reason.
- **WebSockets:** the `media_jobs_updates` channel group pushes every job and log change. Connections are allowed only from the internal network or with a signed admin session.

---

## 7. Scheduled jobs

| Job | Schedule | Purpose |
| :--- | :--- | :--- |
| Raw media cleanup | hourly | Removes processed raw uploads, and HEIC originals left under `sources/`, older than 24 hours |
| Unoptimised media scan | every 2 hours | Queues any profile, collection or card photo that isn't AVIF yet |
| Missing thumbnail scan | nightly, 04:00 | Queues 720px thumbnails for optimised images that lack one. Pages don't wait for it: when a photo's thumbnail is missing, the page shows the full photo and calls `POST /api/request-thumbnail`, which queues that one thumbnail at once (photos in use only, at most once an hour per photo) |
| Storage reconciliation | nightly, 03:00 | Compares per-user storage counters with R2 (dry run) |
| Sandbox cleanup | every 5 minutes | Purges legacy Media Portal uploads that still have an expiry; current sandbox uploads are kept permanently |
| Orphan scan | nightly, 05:00 | Refreshes the cached R2 orphan list (report only) |
| Database backup | hourly | See [Architecture](/tech-docs/Techstack) |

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
- **Storage counters:** `devportal_userstorage` keeps per-user byte counts. They're updated on delete, restore and successful processing, and reconciled nightly.

> **Orphan cleanup:** the orphan scanner (Profiles → Orphans in admin, and the devportal Orphans tab) lists R2 objects that no profile, card or user references. Its delete **permanently** removes them from R2, so check the list first. Photos of soft-deleted profiles and users count as referenced. Files younger than 24 hours are never listed, and the delete re-checks every key against the database, skipping any that became referenced since the scan. Each delete run records who ran it (the signed-in admin's email, or "service token" when devportal called without an admin session), their IP and every key it deleted, in one `ORPHAN_CLEANUP_RUN` row of `media_engine_usageevent`, and logs a WARNING line naming the admin (since 2026-12-14; the cleanup of 2026-12-08 left no record of who ran it). The **Scan** button queues the scan on the maintenance worker and waits for the result; the list otherwise comes from the nightly scan (cached for 24 hours).

---

## 9. Package versions (backend)

| Package | Version |
| :--- | :--- |
| Django | 4.2.30 |
| djangorestframework | 3.16.1 |
| Celery | ≥ 5.3.4 |
| pyvips | ≥ 2.2.3 |
| Pillow | ≥ 10.1.0 |
| blurhash-python | 1.2.2 |
| channels / channels_redis | 4.3.2 / 4.3.0 |
| daphne | 4.2.3 |
| boto3 / django-storages | 1.34.0 / ≥ 1.14.2 |

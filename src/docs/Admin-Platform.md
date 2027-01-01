---
title: Admin Platform — Operations Dashboard
description: What the Travingat team does in admin.travingat.com — profile review, Get Featured approvals, the profile editor and sample profiles, waitlist and users, and the recycle bin — and what each action changes.
category: Architecture
author: Travingat Engineering
updatedAt: 2026-12-31
---

# Admin Platform — Operations Dashboard

`travingat-admin` (`admin.travingat.com`) is where the team runs the platform day to day: approving applications, reviewing profiles, building sample profiles, managing the waitlist and users, and recovering deleted records. Every action goes straight to the backend API and takes effect on the live site immediately.

```mermaid
flowchart TD
    Staff["Team member"] -->|emailed code| Admin["admin.travingat.com"]
    Admin -->|"WireGuard"| API["Backend API\n(main server)"]
    Staff --> Dev["devportal.travingat.com\nMedia Engine & docs"]
    API -->|on profile save| Reval["Refreshes the public\nprofile page immediately"]
```

---

## 1. Sections

| Section | What it's for |
| :--- | :--- |
| **Dashboard** | Counts: Explorer Cards, pending Get Featured requests, published profiles |
| **Featured Requests** | Approve or decline [Get Featured](/tech-docs/Get-Featured) applications; resend invites |
| **Profiles → Review** | The review queue, filtered by status: ready for review, changes requested, published, draft, all |
| **Profiles → Editor** | Build or edit any profile, including sample profiles |
| **Profiles → Orphans** | R2 files no profile, card or user references |
| **Users** | Registered accounts with their card and profile; sample accounts are not listed |
| **Waitlist** | Every signup with its context and funnel status |
| **Reports** | What people reported, sorted by deadline, and members' appeals (see [Reports and appeals](#9-reports-and-appeals)). |
| **Recycle Bin** | Restore or permanently delete removed users, profiles and waitlist entries |
| **Super Admin** | Super admins only: add admins, enable or disable accounts, remove super admin rights |

**Sign-in.** There is no password. An admin enters their email, gets a 6-digit code by email (valid 10 minutes, 5 wrong tries) and types it into six boxes. Only emails with an active admin account get a code; any other email sees the same "a code is on its way" message. A session lasts 7 days from sign-in (Cloudflare Access in front of the admin dashboard and devportal separately asks for a PIN every 24 hours) and is shared with devportal and the design system's Storybook at `design.travingat.com` (`admin_session` cookie on `.travingat.com`), so one sign-in covers all three. Sessions are stored on the server, so signing out or disabling an account ends them at once (the design system rechecks at most a minute later: its nginx asks the backend's `GET /api/admin/session/check` and keeps each answer for a minute; see `deploy/nginx.conf` in the design-system repo). Its sign-in page is a copy of devportal's.

**Who can sign in.** Admin accounts live in the backend's `admins` app, separate from user accounts. The first three are created by a migration: `deva@travingat.com` (super admin), `ravi@travingat.com` and `vishnu@travingat.com` (admins). Every admin and super admin must have an `@travingat.com` address (exactly that domain, not a subdomain): the super admin dashboard, `create_superadmin` and the account model itself refuse anything else, sign-in refuses other domains, and a session for an account outside the domain never works.

| Role | Can |
| :--- | :--- |
| Admin | Everything in the dashboard and devportal |
| Super admin | Also the **Super Admin** page: add admins, enable or disable any account but their own, and remove super admin rights from someone else |

A super admin can never be created or promoted from the dashboard. It is done on the server, which is also the way back in if every super admin is locked out:

```bash
docker exec travingat-backend python manage.py create_superadmin name@travingat.com
```

It creates the account, or promotes an existing one and re-enables it if disabled.

---

## 2. Profile review

```mermaid
flowchart TD
    Q["Review queue"] --> Open["Open a submission"]
    Open --> D{"Decision"}
    D -->|Approve| Live["Published\n'Your profile is now live' email"]
    D -->|Request changes| Why["Reason sent\n'Action required' email\nshown in the creator's wizard"]
```

Sample profiles never appear in the review queue.

- **Approve** works only on a profile waiting for review. The profile is locked while it is approved, so two clicks
  publish once and send one email; approving a profile that is already live changes nothing. Publishing, the
  Explorer Card sync and the waitlist status happen together: if one fails, none of it is saved.
- **Request Changes** works on a profile waiting for review, and again on one already sent back (**Edit Feedback**
  sends the new reason). It is refused for live profiles and drafts.
- **Emails go out after the decision is saved**, from the `celery-email` worker, with up to 5 retries over about 15
  minutes. Each card shows the last email's state (*sending*, *sent* or *failed*) and a **Resend email** button for
  live and sent-back profiles. A failed email never undoes the decision.
- The profile page refresh on app.travingat.com is queued the same way, with 3 retries; pages also refresh on their
  own within an hour.

---

## 3. Featured Requests

```mermaid
flowchart TD
    List["Applications"] --> Approve["Approve"] --> Invite["'You've been selected' email\nwith the profile-builder link"]
    List --> Decline["Decline with a reason"] --> Notice["'Not selected' email"]
    List --> Resend["Resend invite"]
```

---

## 4. Profile editor and sample profiles

The editor is the same multi-step builder creators use, with extra controls for the team: featured on/off, review status, sample badge, Explorer Card style and badge.

- **Sample profiles:**
  - Profiles created without an email (the sample creators on the site) get a placeholder account, `sample+<handle>@travingat.internal`. Nobody can log in to it.
  - The editor's **Sample** toggle only controls the sample badge on the profile.
  - Placeholder accounts are hidden from **Users** and can't be deleted from admin. Each one owns a sample profile and its photos, which hold most of the platform's images.
- **Editing:**
  - Saving re-saves only the sections you changed, and photos already on a profile are never dropped.
  - The public profile page is refreshed straight away.
- **Email field:** it shows the owner's email, and is blank for sample profiles. Changing it does **not** move a profile to another account or change anyone's login email.
- **Explorer Card badge:** profile and card share one badge flag. Toggling it in either place updates both.

---

## 5. Users and waitlist

- **Users:** every registered account, with its Explorer Card and Featured Profile. Deleting a user here is a soft delete; it hides the user, their profile and their waitlist entry, and all can be restored for 30 days. Admin asks why first: **The member asked us to** sends them the deletion emails (see [Recycle bin](#6-recycle-bin)), **We are removing it** (spam, abuse, a fake account) sends nothing.
- **Disable account** (in a user's details, under *Account*): signs the person out on every device at once and stops
  them signing in, with a reason kept for the team. Their profile and card stay as they are. **Enable account** undoes
  it. Sample accounts can't be disabled.
- **Waitlist:** see [Waitlist](/tech-docs/Waitlist). You can resend the confirmation email or remove an entry.

---

## 6. Recycle bin

Users, profiles and waitlist entries removed in admin go to the recycle bin. Each can be **restored** in full or **permanently deleted**.

Deleting a profile takes its owner's Get Featured status off **published**: it follows any edit they still have in progress, otherwise it goes back to **draft** (approved, nothing built). Restoring the profile sets the status back from the profile.

A nightly job (`core.celery.purge_recycle_bin_task`, runs at 02:00 UTC on the maintenance worker) permanently deletes any record whose `deleted_at` is older than 30 days, matching what the admin's countdown promises. Placeholder (sample) accounts are skipped. Each item is deleted on its own: one that fails is logged and skipped, the rest still go, and the job then reports the failure. Purging a profile whose owner is still active leaves the owner's waitlist entry. Until 14 Dec 2026 this job never ran (it was sent to a queue no worker read).

**Emails to a member who asked to be deleted** (`users/deletion.py`, replies go to `hello@travingat.com`):

| When | Email |
| :--- | :---- |
| At once | Your account is hidden and will be deleted on *date*. Reply to get it back. |
| 7 days before | Your account will be deleted in 7 days. |
| 24 hours before | Your account will be deleted in 24 hours. Reply now to keep it. |
| Once deleted | Your account has been deleted. Also sent after a permanent delete by hand. |

- **Someone has to read the replies the same day.** Only an admin can bring an account back, with **Restore**. Restoring stops the emails.
- The nightly job never deletes them before a day has passed since the 24-hour email, so a missed night only makes it later.
- Each deletion is a row in `users_accountdeletion`: why, which admin, and when each email went out. The address is removed from it once the account is gone. The bin shows the reason under **Why**; people deleted before January 2027 say *Not recorded*.

**Permanent delete:**
- **User:** deletes their waitlist entry, their Featured Profile with all its photo rows, their Explorer Card, then the user.
- **Profile:** deletes it with its photo folders, collections and image rows.
- **Placeholder (sample) accounts:** refused.
- **Photos of a deleted account:** their public files, thumbnails and Cloudflare's copies are deleted too, by hand or by the nightly job. Two kinds stay: a photo another profile, card or account still shows, and one held for a report. Accounts deleted before this was added (31 Dec 2026) left their files behind; those are in **Orphans**.
- **Photos of a profile deleted alone:** when the nightly job deletes only the profile, its photos stay and show up in **Orphans**.

---

## 7. Orphan files

**Profiles → Orphans** lists R2 objects that nothing references, in the folders photos are uploaded to: `uploads/`, `featured/`, `landingpage-assets/profiles/`, `landingpage-assets/featured/`, `collection/`, `country/`, `about/`, `cover/`, `avatar/`, `gallery/`, `explorercard/`, `profiles/`, `media/` and the older user-id folders (`<uuid>/...`). Until 2026-12-17 only the first four were scanned. Its delete takes only keys in those folders. Each photo's working files (`raw/`, `optimized/`, `thumbnails/`, `sources/`) are left to the nightly sweep, and the sites' own files are never touched. A new upload folder must be added to `_ORPHAN_SCAN_PREFIXES` (`profiles/views.py`) to be scanned. A file counts as in use when any of these names it, under any host:
- profile and country photos, collection covers and header images;
- user avatars and covers, and Explorer Card photos;
- photos of soft-deleted profiles and users, which count as in use because they can be restored.

Files younger than 24 hours are never listed. Its delete action **permanently removes files from R2**, so review the list first; it skips any file that became referenced since the scan. Each delete run records who ran it (the signed-in admin's email, or "service token" when devportal called without an admin session), their IP and every key it deleted, in one `ORPHAN_CLEANUP_RUN` row of `media_engine_usageevent`, and logs a WARNING line naming the admin (since 2026-12-14; the cleanup of 2026-12-08 left no record of who ran it).

---

## 8. Platform

| | |
| :--- | :--- |
| Framework | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Data | TanStack Query over the backend API |
| Auth | Emailed 6-digit code → 7-day `admin_session` cookie (behind a Cloudflare Access PIN every 24 hours) issued by the backend (`admins` app) |
| Hosting | `travingat-admin` container on the load-test server (since 2026-12-17), served at `admin.travingat.com` through that server's Cloudflare tunnel; it calls the API over WireGuard at `http://10.8.0.1:8000`. See [Servers & Network](/tech-docs/Servers-and-Network) |

---

## 9. Reports and appeals

*Released on 31 Dec 2026 in v0.3.*

Visitors press **Report** on a photo, country, collection, profile or Explorer Card (no account needed). Nothing is automated: a person decides every report.

| Reason | Decide within |
| :--- | :--- |
| Court or government order (added by staff) | 3 hours |
| Child abuse, intimate image, impersonation or fake image | 2 hours |
| Other unlawful content (added by staff) | 36 hours |
| Copyright, privacy, something else | 7 days |

- **What goes out by itself:** the reporter gets the report number and a copy of their report by email. Links in the copy are not clickable, because anyone can type someone else's address in the form, and for child abuse the text and link are left out. Urgent reports sent with the button are also emailed to `hello@travingat.com` (backend `REPORTS_EMAIL`). Someone has to watch that inbox day and night. Other reports only wait in the queue.
- **A complaint that arrives by email** or an official order: use **Add a report**, with the time it arrived, so the deadline counts from then.
- **Actions:** *Hide now, decide later* takes the photo down until you decide. *Remove* needs the rule or law it broke, and emails the member unless you tick that the law forbids it. *Keep* brings back anything you hid. *Ask the reporter* emails them your question.
- **A whole profile or card** can't be hidden from here. Disable the account in Users or unpublish the profile, then tick "I removed it another way".
- **Child abuse:** only super admins and the addresses in `REPORTS_OFFICERS` can open these. Report to the police (cybercrime.gov.in) within 2 hours and record the reference number. Don't download, copy or forward the content. The removed photo cannot be opened in admin; if the police ask for it, a developer fetches it from `blocked/` in storage.
- **Appeals:** the member has 30 days, from the link in their removal email. Ideally a different person answers.
- **Removed photos** are kept for 180 days, locked away from the site. Emptying the recycle bin or purging the account doesn't delete them early. If the police ask for longer, a developer has to extend it.
- **Monthly totals:** pick the month at the bottom of the page and download the CSV.

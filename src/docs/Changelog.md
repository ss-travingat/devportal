---
title: Production Changelog
description: Every release to production, newest first. What changed for people using Travingat, which commits went out in each repo, and any data changes made on the production database.
category: Operations
author: Travingat Engineering
updatedAt: 2026-12-24
---

# Production Changelog

This page lists what reached **production** (app.travingat.com, admin.travingat.com, api.travingat.com), newest first. A push to `main` only reaches the dev server; until it's tagged and released it's listed under **Unreleased**. Times are IST.

| Version | Released | Backend | Landing | Admin | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| v0.1.4 | 2026-12-24 01:55 | (not changed) | (not changed) | `fa792f0` | Admin shows a short error message instead of a page of HTML |
| v0.1.3 | 2026-12-23 19:38 | `df6e96b` | (not changed) | (not changed) | Backend security check green again (Pillow advisory skipped until a fix ships). Nothing changes for people using Travingat |
| v0.1.2 | 2026-12-23 19:19 | `67e591c` | `82ac246` | `633c381` | CI test timeout fix; release-tag docs. Nothing changes for people using Travingat |
| v0.1.1 | 2026-12-23 18:43 | (not changed) | `f96289d` | `2eb3248` | SVG photos refused with a clear message, not "Connection Hiccup" |
| v0.1 | 2026-12-23 14:34 | `3088429` | `0203e3b` | `44fd4b7` | Public card links `/c/<username>`, username cooldown, three-step card form |

---

## Unreleased

On `main` and the dev server, not yet in production.

### Changed

- **Downloaded Explorer Cards fit a Story.** The image is now 1080 × 1920 (9:16), the shape of Instagram, WhatsApp and Facebook Stories, with the card in the middle and a transparent background around it. Before, it was the card with a narrow transparent border, so a Story zoomed in to fill the screen and cropped the edges.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Landing | `1a8ef05` | Place the downloaded card on a transparent 9:16 Story canvas |
| Landing | `6e9ddf4` | Rename `padCanvas.ts` to `storyCanvas.ts`, ready for the change above |

---

## v0.1.4

**Released:** 2026-12-24, 01:55 IST · admin only (backend stayed on v0.1.3, landing on v0.1.2). No migrations.

### Fixed

- **Admin error messages are readable.** When the server answered with an HTML error page, admin could show that page's code as the error. It now shows a short message with the status, such as "Request failed (HTTP 500)". The profile editor no longer shows HTML either, and still says when a username is already taken.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Admin | `fa792f0` | Never show an HTML error page as an error message |

---

## v0.1.3

**Released:** 2026-12-23, 19:38 IST · backend only (landing and admin stayed on v0.1.2). No migrations, and nothing changes for people using Travingat.

### Behind the scenes

- **The backend security check is green again.** `pip-audit` flagged Pillow 13.0.0 for GHSA-rr9w-vmjp-9cg9 (CVE-2026-137940): an `ImageMath` formula that divides or takes a remainder can crash the process. Every Pillow version is affected and no fix has been released yet. Neither the backend nor any of its installed packages uses `ImageMath`, so the check now skips this one advisory. When Pillow ships a fix, upgrade and remove the skip in `.github/workflows/deploy.yml`.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Backend | `df6e96b` | Skip Pillow GHSA-rr9w-vmjp-9cg9 in `pip-audit` until a fix ships |

---

## v0.1.2

**Released:** 2026-12-23. Backend 19:13 IST, landing and admin 19:19 IST. No migrations, and nothing changes for people using Travingat.

### Behind the scenes

- **The every-country picker test no longer times out in CI.** It renders the country picker once for every country, which takes about 4 s on its own but went past its 60 s limit (68 s) while all three repos ran CI at once on the shared runners. That failed admin's dev deploy on 2026-12-23. Its limit is now 180 s in admin and landing.
- **Release tags are version numbers** in the deploy workflow comments, `DEPLOYMENT_GUIDE.md` and the repos' `CLAUDE.md` files, as in these docs.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Admin | `633c381` | 180 s limit for the every-country picker test |
| Landing | `82ac246` | 180 s limit for the every-country picker test |
| Backend | `67e591c` | Docs: release tags are version numbers |
| Landing | `aae21c3` | Docs: release tags are version numbers |
| Admin | `44ca83b` | Docs: release tags are version numbers |

---

## v0.1.1

**Released:** 2026-12-23, 18:43 IST · landing and admin only (the backend stayed on v0.1).

### Fixed

- **SVG photos no longer show "Connection Hiccup".** Picking an SVG as an Explorer Card photo got past the photo picker. The backend refused the upload (`400 Content type not allowed`), as it should, but the card page reported it as a connection problem. Now:
  - Photo pickers offer only the formats the backend takes: JPG, PNG, WebP, AVIF, GIF and HEIC. SVG doesn't appear in the file dialog.
  - If an SVG gets in anyway (drag and drop, "All files"), it's refused on pick with *"SVG files can't be used as photos. Please choose a JPG, PNG, WebP or HEIC photo."* The crop modal doesn't open. This covers every Explorer Card and Get Featured photo picker.
  - In a batch upload, files in the wrong format are skipped and named.
  - When the server refuses an upload, the card page shows **Couldn't Upload Photo** with the reason. Get Featured uploads stop at the first refusal instead of retrying three times.
  - **Save and log out** stays on the page when a photo is refused, so the photo can be swapped without losing the card.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Landing | `08943a3` | Refuse SVG and other unsupported photos with a clear message |
| Landing | `f96289d` | Note admin's copy of `photo-types.ts` |
| Admin | `2eb3248` | Keep the `heic.ts` / `photo-types.ts` helpers in step with landing |

**For developers:** the allowed formats are listed once, in `src/lib/photo-types.ts`. Landing and admin each have a copy, and they must match the backend's `_ALLOWED_CONTENT_TYPES` (`core/views.py`). If you add a format, change all three.

---

## v0.1

**Released:** 2026-12-23. Backend 14:25 IST, then admin and landing at 14:34 IST. This was the first release under release tags. Before it, every push to `main` went straight to production.

### New

- **Public Explorer Card link: `travingat.com/c/<username>`.**
  - The person picks a username in the card form, below their name, and sees straight away whether it's free.
  - Card usernames and profile usernames share one pool, so `/c/<name>` and `travingat.com/<name>` are always the same person.
  - The style chosen in the share popover (Classic, Minimal or Adventure) is saved and is the style the link opens.
  - The old `/ec/...` card links were removed, with no redirect.
- **Card links always read `travingat.com/c/<username>`.** This covers the share popover, the profile's About tab ("My explorer card") and admin. The link that's opened or copied keeps its own host, so on dev it stays on dev. Emails link to `travingat.com/c/<username>`.
- **14-day username cooldown.** A card username, or the username of a live profile, can change once every 14 days. The field says so gently ("Pick one you love. You can change it once every 14 days."). During the cooldown the field is locked and shows the date it can change again. Admins aren't limited.
- **The back of the 3D card shows `@username`** instead of the person's full name. Cards without a username still show the name.
- **The printed card link** on the card footer (Vishnu).

### Changed

- **One Explorer Card form on phone and desktop.** Desktop now uses the same three-step form as mobile, with Back and Next on steps 1 and 2. **Create** or **Update** appears only on step 3. On desktop, step 3 holds the country picker inline; phones still open it as a sheet. The preview column is unchanged.
- **Phones pick the home country from a bottom sheet** (Vishnu).
- **Country pickers list Region | A–Z, with Region selected first**, everywhere in landing and admin.
- **Locked fields look the same everywhere.** A locked email, and a username during its cooldown, show white text with a lock icon.

### Data changes on production

- **Migrations:** `profiles 0043_explorercard_username` (card username, unique ignoring case) and `users 0020_username_cooldown` (`card_username_changed_at`, `handle_changed_at`). Both only add columns.
- **Before the release:** database backup `db_backup_travingat_prod_20261223_085048.dump` (14:20 IST, in R2 `travingat-db-backups/backups/hourly/`). The photo census matched before and after (44 profiles, 17,269 image rows, 111 identity URLs).
- **Card username backfill (15:37 IST).** Cards made before v0.1 had no username, so no card link showed anywhere. For the 31 cards whose owner already had a profile username, that username was copied to the card. None were skipped, and no cooldown was started. The other 12 cards get a link when their owner picks a username in the card form. Backup taken first: `~/backups/before-card-username-backfill-20261223_100752.dump` on the main server.

### Behind the scenes

- **Release tags.** A push to `main` deploys to the dev server only. Production takes a version tag on a commit of `main` (see the [Runbook](/tech-docs/Runbook)).
- **CI:** two runners per repo on the load-test server. Landing and admin run *Tests & build* and *Typecheck & lint* side by side. The backend runs its tests on 3 cores.

### Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Backend | `411049e` | CI/CD: `main` deploys to dev, release tags deploy to production |
| Backend | `a057f23` | Public card link `/c/<username>`, with the chosen username and saved style |
| Backend | `fbb2a6e` | Card links shown as `travingat.com/c/<username>` in production |
| Backend | `52dc958` | 14-day cooldown on card usernames and live profile handles |
| Backend | `3088429` | CI: Django tests on 3 cores |
| Landing | `664b3ee` | CI/CD: `main` deploys to dev, release tags deploy to production |
| Landing | `5ced821` | Get Featured (Framer): optional `appUrl` prop, production by default |
| Landing | `a6c27a6` | `/c/<username>` card link, username field and saved share style |
| Landing | `28d9da4` | Show and copy card links as `travingat.com/c/<username>` |
| Landing | `8e953ae` | `@username` on the card back; cooldown note and lock on username fields |
| Landing | `c8da3f5` | One three-step form on phone and desktop |
| Landing | `b43b3a3` | Printed card link and card footer behaviour (Vishnu) |
| Landing | `55d7705` | Update only on the last step; country picker inline on desktop step 3 |
| Landing | `c0525ff` | Locked fields share one look; country pickers list Region \| A–Z |
| Landing | `1a876c5` | Home country from a bottom sheet on mobile (Vishnu) |
| Landing | `2275766` | CI: tests/build and typecheck/lint as two parallel jobs |
| Landing | `7f084b0` | `CardLinkText` formats the URL and the username separately (Vishnu) |
| Landing | `0203e3b` | Card links shown as `travingat.com/c/<username>` on every host |
| Admin | `25af2b0` | CI/CD: `main` deploys to dev, release tags deploy to production |
| Admin | `6e5315a` | Link Explorer Cards as `/c/<username>` |
| Admin | `8a9c37f` | Show Explorer Card links as `travingat.com/c/<username>` |
| Admin | `0f70a7b` | Country pickers list Region \| A–Z |
| Admin | `3e78ab8` | CI: tests/build and typecheck/lint as two parallel jobs |
| Admin | `44fd4b7` | Card links shown as `travingat.com/c/<username>` on every host |

---

## Adding a release

1. Release as described in the [Runbook](/tech-docs/Runbook): tag each repo that changed with the next version (`v0.1.2` for fixes, `v0.2` for new features), backend first when landing or admin need its new API.
2. Move the **Unreleased** entries into a new section for the version (and start Unreleased again empty). Add a row at the top of the table above, and a section with **New**, **Changed**, **Fixed** and **Data changes on production**, keeping whichever apply.
3. List the commits per repo: `git log --oneline <previous tag>..<new tag>`.
4. Write each entry for someone using Travingat ("the field is locked and shows the date"), not as a commit message. Keep the technical detail in the commits table.

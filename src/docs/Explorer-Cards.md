---
title: Explorer Cards — Shareable Travel Passport
description: How a traveler creates, edits and shares an Explorer Card, what the card stores versus what it reads from the user, and how card and profile photos and countries relate.
category: Product
author: Travingat Engineering
updatedAt: 2027-01-01
---

# Explorer Cards — Shareable Travel Passport

An Explorer Card is a shareable "travel passport": the traveler's name, home country, photos and visited countries, in one of three styles, **Classic**, **Minimal** or **Adventure**. It's the lightest Travingat product. You verify an email, fill in one form, pick a username, and the card is ready to share at `travingat.com/c/<username>`. No Featured Profile is needed.

```mermaid
flowchart LR
    Verify["Verify email\n(one-time code)"] --> Terms["First card only:\naccept the Terms"]
    Terms --> Form["Name, username, country,\n5+ countries, photos"]
    Form --> Card["Card ready\n+ email with edit link"]
    Card --> Share["Card link\ntravingat.com/c/username"]
    Card --> Download["Download image\n(one style or all three)"]
    Card --> Edit["Edit any time"]
```

---

## 1. Creating and editing

1. The visitor verifies their email with a one-time code. This creates (or signs in to) their user account.
   Someone without a card then accepts the Terms: an unticked box, "I am 18 or over and I agree to the Terms of service. I have read the Privacy policy.", and **Accept and continue**. The editor opens only after that. People who already have a card are asked only once `TERMS_ASK_MEMBERS` is on. See "Terms acceptance" below.
2. They fill in one form, in three steps (the same form on phone and desktop, with Back and Next; **Create** or **Update** is on step 3 only):
   - a profile photo and a cover photo (up to 20 MB each; JPG, PNG, WebP, AVIF, GIF or HEIC. SVG and other formats are refused when picked, with a message saying which to use);
   - name, **username** and home country;
   - **at least five** visited countries (inline on desktop step 3, a sheet on phones).

   Each style can have its own cover crop, so all three styles look intentional.
3. On submit:
   - the card is saved and its photos are queued for optimisation;
   - an email ("Your Explorer Card is Ready") is sent the first time the card is created, at most once every 30 minutes, by the email worker (3 retries; skipped once the day's email budget is at 90%). Its edit button is a one-time sign-in link for the owner (`/auth/link?token=…`, 7 days), never a bare page: on a shared browser it signs anyone else out and opens the owner's card. Once used or expired it asks the owner's email for a code, prefilled (`/join/explorercard?email=…`). Its **Apply to get featured** button is the owner's sign-in link too, to the Get Featured page.

The **Create your explorer card** buttons in the welcome and "profile submitted" emails are the same kind of link (purpose `explorer_card_start`): they sign the recipient in (and anyone else out), then show `travingat.com/explorer-card`, whose button continues as the recipient.

### Username

The username is the card's public link, `travingat.com/c/<username>`: lowercase, no `@`, at most 30 characters. It shares **one pool with profile usernames**, so `/c/<name>` and `travingat.com/<name>` are always the same person. Someone else's profile username can't be taken for a card, and the owner can use their own.

- The field checks availability as you type (`GET /api/explorercard/check-username`). A name taken by someone else in the meantime is refused at save (409, `reason: taken`) and the form goes back to step 2.
- **Cooldown:** a username can change once every **14 days**. The field says so gently ("Pick one you love. You can change it once every 14 days."). During the cooldown it is locked (grey text and a lock icon) and says when it can change ("You can change it again on Jan 6."). A change inside the cooldown is refused (409, `reason: cooldown`, `changeable_at`). Admins aren't limited. The same 14 days apply to a **live profile's** username (Get Featured), counted separately.
- **Get Featured uses it too.** Until the owner's profile is live, its username is the card's: filled in and locked in the form, and enforced when the draft is saved. A live profile keeps its own. If a deleted profile still holds the name, the owner chooses another one in Get Featured.
- **A card made from a profile** (a profile added in the admin, or a Get Featured application that is approved) takes the profile's username once the profile is live. A draft's card gets none, since a card's username would lock the one Get Featured offers. A name a card may not have (under 3 characters, reserved, another person's) is left out. Saving a live profile whose card has no username fills it in; a card's own username is never changed this way.
- The back of the 3D card shows `@username` (the name, for a card that has none).
- Cards made before 2026-12-23 had no username. On release, the 31 whose owner had a profile username were given it (see the [Production Changelog](/changelog)). The rest get one when their owner saves the card, or when their live profile is next saved. A card without a username has no public link, and the profile's About tab shows no "My explorer card".

Each person has **one card**. Coming back to create one opens the existing card for editing (`/edit/explorercard`).

The create and edit screens show **Not you?** to the right of the Email label. It ends the session (server and cookies, nothing saved) and goes to `travingat.com/explorer-card` to start again with another email. Which account each link continues as is described in Architecture, section 7.

Nothing is saved until Create or Update, so with unsaved changes the browser's back button asks **Leave without saving?** first (**Keep editing** stays, **Leave** goes back), and a reload or closing the tab shows the browser's own prompt where the browser supports it (not iOS Safari). With nothing entered, back just leaves.

A shared card links to its owner's profile only when the backend reports a published profile for that owner (`published_profile_handle`); a `?handle=` in the share link is never trusted for this.

If the person already has a Featured Profile, the form is prefilled from it: name, country, countries and photos.

---

## 2. What the card stores and what it shares

The card shares the person's identity with their profile. Both read it from the user record (see [Data Model](/tech-docs/Data-Model)).

| On the user (shared with the profile) | On the card only |
| :--- | :--- |
| Name, home country | Profile-photo crop (one for all styles) |
| Visited countries | Cover crop for each style |
| Card style, badge | Photos uploaded on the card itself |

### Photos

```mermaid
flowchart TD
    Q{"Photo uploaded\non the card?"} -->|no| U["Card shows the user's\n(profile's) photo"]
    Q -->|yes| P{"Has a Featured\nProfile?"}
    P -->|yes| C["Kept on the card only;\nprofile photo unchanged"]
    P -->|no| N["Becomes the person's photo"]
```

- **No photo of its own:** the card shows the person's profile photo and cover, and follows any change to them.
- **Photo uploaded on the card, with a profile:** the card keeps it, and the profile's photo is not changed. Saving the profile later does not touch the card's photos either (nor the crops drawn on them); only a card that has no photo of its own follows the profile's crop.
- **Profile created after the card:** the profile starts with the card's photos if it was created without its own. After that the two are separate.
- **Resubmitting the photo the form prefilled** doesn't count as uploading a new one.

### Countries

There is one list of visited countries per person. Submitting the card form:
- **with a profile**, only *adds* countries, because each country can hold a photo folder on the profile. A newly added country gets an empty folder.
- **without a profile**, saves the list exactly as picked.

---

## 3. Sharing and download

- **Card link:** `travingat.com/c/<username>`. It opens a public, read-only view in the style the owner chose in the share popover (saved with `PATCH card_style`); no login is needed to look. Everywhere a link is shown (share popover, the profile's About tab, admin) it reads `travingat.com/c/<username>`. What is opened or copied keeps its host, so on the dev server it stays on dev. The old `/ec/<id>-<a|b|c>` links were removed on 2026-12-23 with no redirect. A card that doesn't exist shows the 404 page; when the backend is busy or failing (429, 5xx, unreachable) the link shows the error screen with Try again instead, so a visitor is never told a real card is missing.
- **Download:** a high-resolution image rendered in the browser, identical on every device. "Download all" bundles the three styles into one ZIP file.
- **Share:** the native share sheet on mobile, copy-link on desktop.

---

## Terms acceptance

Each acceptance is one row in `users_termsacceptance`, kept as evidence:

- **Who:** user id and email (both copied, so the row outlives the account).
- **What:** Terms and Privacy policy version, the exact words next to the box and on the button, and the two links.
- **When and how:** server time, IP address, browser, the sign-in (session id) and when its email code was verified, and where it happened (`surface`: `explorer_card`, `get_featured` or `member_update`).

The database refuses to change or delete a row. One row per person per version.

- **Look someone up:** `python manage.py terms_acceptance <email or user id>` in the backend container prints their rows as JSON.
- **Enforced by the backend:** a first card is refused with 403 `terms_required` until accepted. `TERMS_ENFORCE=false` turns the refusal off.
- **Get Featured asks too:** the box sits above Submit on the application form, on the app page and in the Framer component. Accepting once covers both. An application without a tick is refused only with `TERMS_ENFORCE_GET_FEATURED=true`: set it after the Framer component with the box is published, because the older one sends no tick.
- **Not asked:** the waitlist.

### Versions and the change log

The Terms and the Privacy policy have a version each: the date it starts. The texts are in the backend's database (`users_policyversion`), with what changed and whether it is important. Anyone can read them at [app.travingat.com/terms](https://app.travingat.com/terms) and [/privacy](https://app.travingat.com/privacy), and [/legal](https://app.travingat.com/legal) lists every version. The team's view is [Terms and privacy](/policies) in devportal: each version with its number, its text and how many people agreed, and a change log of both. An important change gets a new whole number (2.0), a small one a point (1.1).

| Change | What people see |
| :--- | :--- |
| Small (a typo, a clearer sentence) | Only a line on `/legal` |
| Important, Terms | Members tick the box again before a signed-in page opens. First cards and Get Featured applications ask again too |
| Important, Privacy policy | Members see once what changed, with a **Continue** button. This isn't consent: a use of data that needs consent asks separately |

**To publish a new version:**

1. In [Terms and privacy](/policies), press **Update Terms of service** or **Update Privacy policy** and paste the new text. Headings, lists, bold and links from Google Docs or Word are kept. Any admin can do this.
2. Write what changed, one sentence per line, and tick **Important change** if people have to agree again. **Save draft** shows how it will look.
3. A **super admin** presses **Publish** and chooses the day it starts. With a day ahead, the old text stays until then and people are told "starts on ...".

Nothing has to be released. A draft with a `[FILL IN: ...]` left can't be published, and a published version can't be changed or deleted: the database refuses. Production and Dev have their own versions, so try it on Dev first. travingat.com in Framer isn't connected to this: its links should go to app.travingat.com/terms and /privacy.

**Existing members** (a card, an approved profile, or an earlier acceptance) meet the screen on `/explorercard`, `/edit/explorercard`, `/get-featured` and `/get-featured/create`. Their public pages stay open to visitors. Someone who doesn't agree can sign out, or write to hello@travingat.com to have the account deleted. Only the screen stops them: the API still saves for them.

**`TERMS_ASK_MEMBERS`** (backend) switches that screen on. It is **off** when unset. `true` asks everyone; a list of emails and `@domains` (`deva@travingat.com,@travingat.com`) asks only those, to try it first. Turn it on only when app.travingat.com/terms and /privacy are released and show the texts people should agree to.

A Privacy notice someone has seen is a row in `users_privacynotice` (user, version, time). It is only there so it isn't shown twice, and it goes with the account.

---

## 4. Why it's built this way

- **Low friction:** the only gates are an email code and, once, the Terms box, which suits a feature meant to spread.
- **One card per person:** it stays focused, and editing is always available.
- **One identity:** name, country and countries are shared with the profile, so they never disagree. Photos can differ, because a card is often styled differently from a profile.
- **A way in:** many people who start with a card go on to apply for a [Featured Profile](/tech-docs/Get-Featured).

---

## 5. API reference

| Endpoint | Purpose |
| :--- | :--- |
| `POST /api/auth/accept-terms` | `{accepted: true, version}` from the signed-in person; records the acceptance. 409 `terms_changed` when `version` is not the current one. What to show comes from the `terms` block of `/api/auth/me` |
| `POST /api/auth/privacy-notice` | `{version}` from the signed-in person, who pressed Continue on the notice about a changed Privacy policy. 409 `privacy_changed` when `version` is not the current one. What to show comes from the `policyUpdate` block of `/api/auth/me` |
| `GET /api/policies` | Every published version of the Terms and the Privacy policy, newest first, without the texts. Public |
| `GET /api/policies/<terms or privacy>` | The text in force, in Markdown; `?version=2026-12-30` gives another published one, 404 if there is none. Public |
| `GET /api/internal/devportal/policies` | Both documents with the draft, every text and how many people answered. Admins |
| `PUT /api/internal/devportal/policies/<document>/draft` | `{text, summary, important, updated_at}`. Admins. 409 when someone else changed the draft after `updated_at` |
| `POST /api/internal/devportal/policies/<document>/publish` | `{starts_on, updated_at}`. Super admins |
| `POST /api/explorercard` | Create or update the signed-in user's card (multipart; `username` is required for a card that has none, refused with 409 when taken or in its cooldown, and the response includes `username_changeable_at`; `visitedCountries` is a JSON list of up to 300 names or codes). Photos are sent as `existingProfileImage` / `existingCoverImage` URLs (the browser uploads to storage first); they must be `http(s)` links of at most 1,024 characters, so a temporary `blob:` address is refused. `cardStyle`, when sent, must be Classic, Minimal or Adventure. A first card is refused (403 `terms_required`) until the Terms are accepted. A rejected request saves nothing |
| `GET /api/explorercard/<id>` | Read a card by card id, profile id, user id, id prefix or handle. Public (it backs the share page), so the response has **no email**: only the owner and admins get it. A deleted account's card is not served |
| `PATCH /api/explorercard/<id>` | `card_style` (Classic, Minimal or Adventure; the style the public link shows), by the owner or an admin. `show_badge` (the Founding Explorer badge, a real boolean) is **admin only**: the card editor never offers it, so the owner can't grant it to themselves |
| `GET /api/explorercard/username/<username>` | The card behind `travingat.com/c/<username>`. Public, same response as `GET /api/explorercard/<id>` |
| `GET /api/explorercard/check-username?username=` | Whether the signed-in person may use this username for their card: `{available}` or `{available: false, reason}` |
| `GET /api/explorercard/prefill` | Prefill data from the user's Featured Profile, plus `username_changeable_at` while the cooldown runs |

The card returns `visited_countries` as display names, `card_style` capitalised (`Classic`), and `cover_crop_data` keyed by style (`{"Classic": ..., "Minimal": ..., "Adventure": ...}`).

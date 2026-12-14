---
title: Explorer Cards — Shareable Travel Passport
description: How a traveler creates, edits and shares an Explorer Card, what the card stores versus what it reads from the user, and how card and profile photos and countries relate.
category: Product
author: Travingat Engineering
updatedAt: 2026-12-14
---

# Explorer Cards — Shareable Travel Passport

An Explorer Card is a shareable "travel passport": the traveler's name, home country, photos and visited countries, in one of three styles, **Classic**, **Minimal** or **Adventure**. It's the lightest Travingat product. You verify an email, fill in one form, and the card is ready to share. No Featured Profile is needed.

```mermaid
flowchart LR
    Verify["Verify email\n(one-time code)"] --> Form["Name, country, 5+ countries,\nphotos, style"]
    Form --> Card["Card ready\n+ email with edit link"]
    Card --> Share["Short link\napp.travingat.com/ec/..."]
    Card --> Download["Download image\n(one style or all three)"]
    Card --> Edit["Edit any time"]
```

---

## 1. Creating and editing

1. The visitor verifies their email with a one-time code. This creates (or signs in to) their user account.
2. They fill in one form:
   - name and home country;
   - **at least five** visited countries;
   - a profile photo and a cover photo (up to 20 MB each);
   - a card style.

   Each style can have its own cover crop, so all three styles look intentional.
3. On submit:
   - the card is saved and its photos are queued for optimisation;
   - an email ("Your Explorer Card is Ready") is sent the first time the card is created, at most once every 30 minutes, by the email worker (3 retries; skipped once the day's email budget is at 90%). Its edit button is a one-time sign-in link for the owner (`/auth/link?token=…`, 7 days), never a bare page: on a shared browser it signs anyone else out and opens the owner's card. Once used or expired it asks the owner's email for a code, prefilled (`/join/explorercard?email=…`). Its **Apply to get featured** button is the owner's sign-in link too, to the Get Featured page.

The **Create your explorer card** buttons in the welcome and "profile submitted" emails are the same kind of link (purpose `explorer_card_start`): they sign the recipient in (and anyone else out), then show `travingat.com/explorer-card`, whose button continues as the recipient.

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

- **Short link:** `app.travingat.com/ec/<id>-<a|b|c>`, where `a` = Classic, `b` = Minimal and `c` = Adventure. It opens a public, read-only view; no login is needed to look. A card that doesn't exist shows the 404 page; when the backend is busy or failing (429, 5xx, unreachable) the link shows the error screen with Try again instead, so a visitor is never told a real card is missing.
- **Download:** a high-resolution image rendered in the browser, identical on every device. "Download all" bundles the three styles into one ZIP file.
- **Share:** the native share sheet on mobile, copy-link on desktop.

---

## 4. Why it's built this way

- **Low friction:** the only gate is an email code, which suits a feature meant to spread.
- **One card per person:** it stays focused, and editing is always available.
- **One identity:** name, country and countries are shared with the profile, so they never disagree. Photos can differ, because a card is often styled differently from a profile.
- **A way in:** many people who start with a card go on to apply for a [Featured Profile](/tech-docs/Get-Featured).

---

## 5. API reference

| Endpoint | Purpose |
| :--- | :--- |
| `POST /api/explorercard` | Create or update the signed-in user's card (multipart; `visitedCountries` is a JSON list of up to 300 names or codes). Photos are sent as `existingProfileImage` / `existingCoverImage` URLs (the browser uploads to storage first); they must be `http(s)` links of at most 1,024 characters, so a temporary `blob:` address is refused. `cardStyle`, when sent, must be Classic, Minimal or Adventure. A rejected request saves nothing |
| `GET /api/explorercard/<id>` | Read a card by card id, profile id, user id, id prefix or handle. Public (it backs the share page), so the response has **no email**: only the owner and admins get it. A deleted account's card is not served |
| `PATCH /api/explorercard/<id>` | Update the Founding Explorer badge (`show_badge`, a real boolean). **Admin only**: the card editor never offers the badge, so the owner can't grant it to themselves |
| `GET /api/explorercard/prefill` | Prefill data from the user's Featured Profile |

The card returns `visited_countries` as display names, `card_style` capitalised (`Classic`), and `cover_crop_data` keyed by style (`{"Classic": ..., "Minimal": ..., "Adventure": ...}`).

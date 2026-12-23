---
version: Unreleased
---

## Changed

### Downloaded Explorer Cards fit a Story

Tags: Explorer Card, Sharing

The image is now 1080 × 1920 (9:16), the shape of Instagram, WhatsApp and Facebook Stories, with the card in the middle and a transparent background around it. Before, it was the card with a narrow transparent border, so a Story zoomed in to fill the screen and cropped the edges.

### A locked username is greyed out

Tags: Username, Explorer Card, Get Featured

A username that can't be changed yet was still white, like one you can edit. It is now grey, with the lock icon, on the Explorer Card and in Get Featured.

## Fixed

### Get Featured uses your Explorer Card username

Tags: Get Featured, Username, Explorer Card

Someone with an Explorer Card was asked to choose a username again in Get Featured. The card's username is now filled in and locked there, and it changes only on the card. Once the profile is live it keeps its own username, with the 14-day rule as before.

### Creating an Explorer Card completes the user record

Tags: Explorer Card, Account

Someone with a card but no Get Featured profile had no country flag code on their user record. Saving a card now fills it in with the name, country, photos and visited countries, and it changes when the country does.

### Get Featured's Countries visited step opens on Region

Tags: Get Featured, Country picker

The step still opened on "Alphabetical", next to "Regions". It now shows **Region | A–Z** with Region selected first, like every other country picker. On the site, all the pickers now share one switch, so they can't drift apart again.

## Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Backend | `7162c81` | Save the country flag code for people with a card and no profile |
| Backend | `7f4a2da` | Get Featured uses the card's username until the profile is live |
| Landing | `54154b3` | Grey out a locked username |
| Landing | `12827dc` | Show that username filled in and locked |
| Landing | `718657f` | One shared Region \| A–Z switch; the Get Featured step opens on Region |
| Landing | `1a8ef05` | Place the downloaded card on a transparent 9:16 Story canvas |
| Landing | `6e9ddf4` | Rename `padCanvas.ts` to `storyCanvas.ts`, ready for the change above |

---
version: Unreleased
---

## Changed

### Downloaded Explorer Cards fit a Story

Tags: Explorer Card, Sharing

The image is now 1080 × 1920 (9:16), the shape of Instagram, WhatsApp and Facebook Stories, with the card in the middle and a transparent background around it. Before, it was the card with a narrow transparent border, so a Story zoomed in to fill the screen and cropped the edges.

## Fixed

### Get Featured's Countries visited step opens on Region

Tags: Get Featured, Country picker

The step still opened on "Alphabetical", next to "Regions". It now shows **Region | A–Z** with Region selected first, like every other country picker. On the site, all the pickers now share one switch, so they can't drift apart again.

## Commits

| Repo | Commit | Change |
| :--- | :--- | :--- |
| Landing | `718657f` | One shared Region \| A–Z switch; the Get Featured step opens on Region |
| Landing | `1a8ef05` | Place the downloaded card on a transparent 9:16 Story canvas |
| Landing | `6e9ddf4` | Rename `padCanvas.ts` to `storyCanvas.ts`, ready for the change above |

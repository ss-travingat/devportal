---
version: Unreleased
---

## New

### Preview your public card from the edit page

Tags: Explorer Card, Sharing

A "Preview public link" button on the edit page opens your saved card in a new tab, as visitors see it. Changes you haven't saved yet don't show there.

### Stars behind the shared card

Tags: Explorer Card

The page a card link opens now has moving stars at the top, behind the 3D card.

## Changed

### Downloaded Explorer Cards fit a Story

Tags: Explorer Card, Sharing

The image is now 1080 × 1920 (9:16), the shape of Instagram, WhatsApp and Facebook Stories, with the card in the middle and a transparent background around it. Before, it was the card with a narrow transparent border, so a Story zoomed in to fill the screen and cropped the edges.

### A locked username is greyed out

Tags: Username, Explorer Card, Get Featured

A username that can't be changed yet was still white, like one you can edit. It is now grey, with the lock icon, on the Explorer Card and in Get Featured.

### Your card's preview shows its own link

Tags: Explorer Card, Sharing

The preview and share page now end with your card's link (travingat.com/c/username), as the downloaded image already did. Before, they said "Join me on Travingat". Without a valid username they still do.

### Home country opens the same list on desktop and phones

Tags: Explorer Card, Country picker

On desktop, "Where are you from?" was a text field with a dropdown. It now opens the searchable list that phones have, inside the form.

### Places are shown as "City, Country"

Tags: Get Featured, Profiles, Admin, Locations

Homeland and Currently in used to offer counties and municipal zones, with long names that included the state. They now offer cities, towns, villages and countries. A state or province is offered only when you type its own name, such as "Goa, India". Places saved earlier are shown without the state; the saved data hasn't changed.

## Fixed

### Photos no longer disappear in Get Featured

Tags: Get Featured, Photos

Photos could vanish if they were added during a save, if their upload failed, or after switching browser tabs. They are now kept. For someone whose profile is already live, Get Featured also loaded the live profile instead of the draft, and the next save wrote over the draft. It now loads the draft.

### Moving Get Featured to a second tab keeps your last edit

Tags: Get Featured

Opening Get Featured in a second tab could lose the last edit from the first one, or say the profile was changed on another device. The second tab now waits for the latest version, showing "Moving your progress to this tab…".

### The card username is kept when the session expires

Tags: Explorer Card, Username

If you were signed out while editing your card, the username you had typed was lost when you signed back in. It now comes back with the rest of the form.

### Opening an email link twice no longer signs you out

Tags: Account

When the same sign-in link was opened in two tabs at once, the second tab could sign the first one out.

### Back returns to the right profile tab

Tags: Profiles

Leaving a profile just as it loaded could make the back button open the first tab instead of the one you were on.

### Creating a profile keeps the card style

Tags: Explorer Card, Admin

When a profile was created for someone with an Explorer Card, their card could go back to the Minimal style. It now keeps the style they chose, and the admin editor starts with it.

### Waitlist and Get Featured forms on travingat.com

Tags: Forms, Error messages

These fixes are in the Framer components, so they reach travingat.com when the components are pasted into Framer again, not with a release.

- Waitlist sign-ups go to the app. On travingat.com they could go to Framer instead and never arrive.
- The success message shows only when the sign-up was really received.
- A rejected email shows the reason instead of "Server returned 400".
- The Get Featured form can check profile links again.
- The page no longer scrolls down to the waitlist bar by itself when it loads.

### Get Featured uses your Explorer Card username

Tags: Get Featured, Username, Explorer Card

Someone with an Explorer Card was asked to choose a username again in Get Featured. The card's username is now filled in and locked there, and it changes only on the card. Once the profile is live it keeps its own username, with the 14-day rule as before.

### Creating an Explorer Card completes the user record

Tags: Explorer Card, Account

Someone with a card but no Get Featured profile had no country flag code on their user record. Saving a card now fills it in with the name, country, photos and visited countries, and it changes when the country does.

### Get Featured's Countries visited step opens on Region

Tags: Get Featured, Country picker

The step still opened on "Alphabetical", next to "Regions". It now shows **Region | A–Z** with Region selected first, like every other country picker. On the site, all the pickers now share one switch, so they can't drift apart again.

## Behind the scenes

### Browser tests run before every release

Tags: CI, Releases

Every production release now waits for the browser tests, which run on the dev server. If one fails, nothing is released. Dev deploys don't wait; the same tests check dev every night.

### Local development stays away from production

Tags: Security

The local Docker setup loaded the production settings over the development ones, so a local backend could start on the production database. It now reads only the development settings. A local frontend can also sign in and save on the shared dev backend.

## Commits

| Repo    | Commit    | Change                                                                        |
| :------ | :-------- | :---------------------------------------------------------------------------- |
| Backend | `7162c81` | Save the country flag code for people with a card and no profile              |
| Backend | `7f4a2da` | Get Featured uses the card's username until the profile is live               |
| Backend | `e1dfe27` | Get Featured loads the draft being edited, not the live profile               |
| Backend | `c754e1d` | Keep the card style when a profile is created without one                     |
| Backend | `9ecd1b2` | Local Docker reads only `.env.dev`                                            |
| Backend | `9d9c8f7` | Gate script that runs the browser tests on the dev server                     |
| Backend | `adc36ee` | Run the gate before every deploy                                              |
| Landing | `54154b3` | Grey out a locked username                                                    |
| Landing | `12827dc` | Show that username filled in and locked                                       |
| Landing | `718657f` | One shared Region \| A–Z switch; the Get Featured step opens on Region        |
| Landing | `1a8ef05` | Place the downloaded card on a transparent 9:16 Story canvas                  |
| Landing | `6e9ddf4` | Rename `padCanvas.ts` to `storyCanvas.ts`, ready for the change above         |
| Landing | `825ef3a` | Framer: send waitlist sign-ups to app.travingat.com                           |
| Landing | `e02da36` | Framer: show the API's email error; let Get Featured check links              |
| Landing | `ea3cab9` | Framer: waitlist bars don't scroll the page on load                           |
| Landing | `8e40499` | Framer: show success only when the API really answered                        |
| Landing | `0183afb` | Keep photos through tab switches and slow or failed saves                     |
| Landing | `d3ca3c8` | Show places as "City, Country"                                                |
| Landing | `2a27186` | Offer a state only when its own name is typed                                 |
| Landing | `3f0b89b` | "Preview public link", the card's link in the preview, Framer component tests |
| Landing | `53703a7` | One home country list for desktop and phones                                  |
| Landing | `7bbdd18` | Moving stars behind the 3D card                                               |
| Landing | `3adc966` | Keep the stars in the top 30% of the window                                   |
| Landing | `9e9cc74` | Let a local frontend use the shared dev backend                               |
| Landing | `25dbf14` | Local Docker reads only `.env.dev`                                            |
| Landing | `1a31ac8` | Keep the other tab's sign-in when one email link is opened twice              |
| Landing | `e7204cf` | Keep the card username when the session expires                               |
| Landing | `0e5026b` | Read the profile tab from the URL before changing the URL                     |
| Landing | `42085e3` | Load the latest draft before editing in a second Get Featured tab             |
| Landing | `c04689d` | Update the browser tests; add Linux reference screenshots                     |
| Landing | `c568e3d` | Retry the test mail catcher on a busy machine                                 |
| Landing | `57fddf4` | Run the browser tests before every deploy                                     |
| Admin   | `5328fce` | Show places as "City, Country"                                                |
| Admin   | `202f01b` | Offer a state only when its own name is typed                                 |
| Admin   | `5ffe48e` | Let a local admin use the shared dev backend                                  |
| Admin   | `e771802` | Local Docker reads only `.env.dev`                                            |
| Admin   | `dd3d771` | Start the editor with the card style the person chose                         |
| Admin   | `7f8ae16` | Update the browser tests; add Linux reference screenshots                     |
| Admin   | `d07d608` | Run the browser tests before every deploy                                     |
| Admin   | `91dc85d` | Steadier screenshot test for the row menu                                     |

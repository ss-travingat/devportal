# Devportal revamp: audit, plan and implementation plan

1 January 2027. **Status:** all phases are built and live. The audit describes devportal as it was before.

**Goal:** rebuild every devportal screen with the Travingat design system, fix the UX, and remove the AI-generated look, as we did in admin. What the team can do, the page addresses and the API calls stay the same.

**Fixed rule:** the design system is used as it is. Nothing in the `design-system` repo is edited. Devportal takes only its primitives, colours and fonts; every larger part is built in devportal and stays there.

**How this was checked:** I read the code of every page and opened each one on a laptop with sample data, at desktop size and a few at phone size. I did not press anything against production.

---

# Part 1: Audit

## The main cause

Devportal has no shared parts. Each page draws its own header, buttons, tabs, popups and status labels.

| What                                 | Found in devportal                              | Should be                               |
| ------------------------------------ | ----------------------------------------------- | --------------------------------------- |
| Hand-picked colours                  | About 1,700 uses, 150 different shades          | Theme colours only                      |
| Text sizes                           | 19, with 194 uses smaller than 12 px            | The 12 type styles in the design system |
| Raw `<button>`                       | 132, in 25 files                                | One Button and one Icon button          |
| Hand-built overlays                  | 9; only 4 files announce themselves as a dialog | One Dialog and one Side panel           |
| Browser pop-ups (`alert`, `confirm`) | 15                                              | Dialogs and toasts                      |
| Fonts                                | Geist and Geist Mono                            | Inter and Inter Display                 |
| Tests                                | None                                            | Unit and browser tests, as in admin     |

These counts leave out the three Framer components, which are copies of code from the main app.

## Wrong information and bugs

These come first because they mislead people today. They don't need the new design to be fixed.

1. **Cancelling a permanent delete says it was deleted.** In the Recycle Bin, press Purge, then Cancel. The page shows "Asset and variants permanently deleted", although nothing was deleted. I saw this happen.
2. **Cancelling "Empty Recycle Bin" shows a code error:** "Cannot read properties of undefined (reading 'status')". I saw this happen too.
3. **"All Systems Operational" is fixed text.** The sidebar shows it with a green pulsing dot even during an outage.
4. **When the backend is down, Media Engine can show zeros as if they were real:** 0 assets, 0 running jobs. The API marks these as offline, but the page ignores the mark. Home handles it for its numbers, but its Media Engine card then says "Online".
5. **Services shows "No services found" when loading fails.** The error goes only to the browser console.
6. **Media Moderation is out of date.** It says the photo check is "not on the live site yet". It has been live since v0.2, on 29 December.
7. **Home says uploads have "15-min retention".** The upload page says files are kept permanently.
8. **"Sync (10s)" refreshes every 15 seconds.**
9. **A failed file is labelled in blue** on its own page, and in red everywhere else.

## What makes it look AI-generated

- **Big names for simple things:** "Developer Control Plane", "Unified Pipeline Breakdown", "Fast-Track Mode: Integrated Pipeline", "Original Format Ingestion Breakdown".
- **A tile that says nothing:** Services has a "Business Timezone" tile that always shows IST.
- **A colour for everything:** blue, purple, green, amber and red icon boxes side by side, with no meaning behind them. Two scan buttons that do similar jobs are blue and purple.
- **Decoration with no job:** a purple glow behind the login, coloured button shadows, sparkle icons, pulsing dots, arrows that slide on hover.
- **Small spaced capitals** above almost every number and table (61 places).
- **Code-style text for ordinary numbers** (144 places), so prices and counts look like terminal output.
- **Cards that repeat the sidebar:** Home has eight cards, and all but one lead where the sidebar already does.

## UX problems, most serious first

1. **Destructive actions are easy to press.** "Purge Failed (404) Jobs" and the bin icon on a file in the Media Library act at once, without asking. "Purge Failed" sits next to "Retry All Failed" in a similar red. The first can't be undone.
2. **"Purge Failed (404) Jobs" does more than its name says.** It removes every failed job, not only the 404 ones, and some broken file records with them.
3. **The bin shows a count but not all its files.** It loads the first 20 and has no page controls, while "Empty Recycle Bin" deletes all of them.
4. **Media Engine does too much on one page.** Five tabs, four tiles, five header controls and up to three warning buttons compete. The open tab, filters and page number are not in the address, so a refresh or a shared link always returns to the queue.
5. **"Scan Orphans" is both a button and a tab.** The button in the header starts a scan and changes the tab.
6. **The same page has two names.** The sidebar says "Services", the page "Service Payments". The sidebar says "Media Portal", the page "Media Engine Image Optimizer".
7. **The same button twice.** Services has "Add Subscription" at the top and "Add Service" in the filter row. Both open the same form.
8. **A file has two different detail views:** a side panel from the list and a separate page, with different layout and wording.
9. **Production or dev isn't obvious.** Dev shows an amber banner, but Production, where a mistake costs more, shows only a small green button.
10. **Every page has a "Back" button** beside a path that already leads back. On Framer Components, the path leaves out the page's name.
11. **On a phone, the numbers push the work down.** In Services and Media Engine, four stacked tiles fill the first screen before the list starts.
12. **Accessibility gaps.** 110 texts are white at 20 to 40%, which is hard to read. Most popups don't hold keyboard focus. Most form labels in the service form are not linked to their field.
13. **Dates don't match.** The changelog shows IST in one format, Media Engine uses the browser's time zone and a US format.

## Page by page

| Page              | Address              | Main problems                                                      | Work    |
| ----------------- | -------------------- | ------------------------------------------------------------------ | ------- |
| Login             | `/login`             | Purple glow, separate look                                         | Small   |
| Home              | `/`                  | Repeats the sidebar; doesn't show what needs attention             | Rebuild |
| Media Engine      | `/media-engine`      | Five tabs, wrong messages, unsafe buttons                          | Largest |
| One file          | `/media-engine/[id]` | Second version of the side panel, browser pop-ups                  | Medium  |
| Media Portal      | `/media-portal`      | Name, long technical text, no question before clearing the list    | Medium  |
| Media Moderation  | `/media-moderation`  | Good structure, old information                                    | Small   |
| Services          | `/service-payments`  | Two add buttons, empty tile, hidden load error, 600-line table     | Large   |
| Tech Docs         | `/tech-docs`         | Works well; faint text, search covers titles and descriptions only | Medium  |
| Changelog         | `/changelog`         | Best page in devportal; needs new parts only                       | Small   |
| Framer Components | `/framer-components` | Cards for three items, missing name in the path                    | Small   |

---

# Part 2: Plan

## What can be reused from admin

Admin already solved most of this, so devportal starts further ahead.

| From admin                                                                   | Used in devportal for                      |
| ---------------------------------------------------------------------------- | ------------------------------------------ |
| The copied design system, its sync script and its "not edited" test          | The same, from the same commit (`267b3a6`) |
| Fields, table, tabs, menu, side panel, page controls, confirm dialog, toasts | Every list, form and popup                 |
| Sidebar and phone menu                                                       | The same frame, with devportal's links     |
| Six-box code entry                                                           | Login                                      |
| The rules test                                                               | The same rules, checked on every push      |

The design system has had no new commits since admin copied it, so both apps will match.

**New parts, only for devportal:** the document reader (headings, tables, code, contents list), the diagram viewer's frame, the upload area and the production or dev switch.

## New structure

| Group | Item                                         | Address              | Today             |
| ----- | -------------------------------------------- | -------------------- | ----------------- |
|       | Home                                         | `/`                  | Overview          |
| Media | Media engine                                 | `/media-engine`      | Media Engine      |
|       | Asset uploads                                | `/media-portal`      | Media Portal      |
|       | Photo moderation                             | `/media-moderation`  | Media Moderation  |
| Docs  | Tech docs                                    | `/tech-docs`         | Tech Docs         |
|       | Changelog                                    | `/changelog`         | Changelog         |
| Tools | Services                                     | `/service-payments`  | Services          |
|       | Framer components                            | `/framer-components` | Framer Components |
| Links | System status, Grafana, Design system, Admin | New tab              | Two of these      |

Addresses stay the same, so bookmarks and links in emails and docs keep working.

## Rules for every screen

The same rules as admin (`travingat-admin/docs/design-system.md`), plus these for devportal:

1. A number is shown only when it's real. If the backend can't be reached, the page says so and shows no zeros.
2. Production or dev is always visible on pages that can change files, and every confirmation names the server.
3. Times are shown in IST, in one format.
4. Tabs, filters and page numbers are kept in the address.
5. Fixed-width text is only for code, commit numbers and file IDs.

## What each screen becomes

- **Login:** logo, one field, one button, then the six boxes. Same as admin.
- **Home:** what needs attention first: failed jobs, services that renew in the next 14 days, and anything that couldn't be loaded. Then plain totals and the latest release. No card grid.
- **Media engine:** four tabs: Queue, Library, Recycle bin, Storage cleanup. One row of plain totals. Retry, clean-up and scan actions move into one menu, and each one asks first with a plain description of what it will delete. Benchmarks become a section at the bottom of Queue.
- **One file:** one set of details, used by both the side panel and the page.
- **Asset uploads:** an upload area, a compression switch with one line of explanation, and the list.
- **Photo moderation:** the same content with correct status, and the report download.
- **Services:** plain totals, one add button, a table with search and filters, a side panel for details, and a proper form. On phones, the list starts on the first screen.
- **Tech docs and Changelog:** the same layout with readable text and design system type. Search also covers the text inside the documents.
- **Framer components:** a short list with Preview and Download.

## Not included

- Backend changes, new features or new permissions
- Changes to the design system repo
- The three Framer components themselves; only the page around them changes
- The content of the tech docs, and the moderation PDF
- Admin and the web app

---

# Part 3: Implementation plan

## How it ships

Devportal is different from admin: a push to `main` goes live, because Vercel deploys it straight away. There is no dev site in between, and Vercel doesn't wait for our checks.

All work happens on `main`, without a branch. You review each phase on your laptop, connected to the dev backend, before it is pushed. So every phase must be complete and safe to go live by itself: old and new pages stand side by side until the last phase. The new styles only apply inside `className="ds"`, so pages that are not rebuilt yet keep their look.

## Phase 0: Fix what misleads people

Small fixes in the current design, merged to `main` on their own.

- [x] Cancelling a delete does nothing and says nothing
- [x] Ask before "Purge failed jobs" and before moving a file to the bin; say what is removed
- [x] Remove "All Systems Operational"; keep the link to the status page
- [x] Say when the backend can't be reached, on Media Engine, Home and Services
- [x] Correct the Media Moderation status, "15-min retention" and "Sync (10s)"
- [x] Page controls in the Recycle Bin

## Phase 1: Foundation

- [x] Copy in the design system, its sync script and the "not edited" test
- [x] Copy in admin's parts; build the devportal-only ones
- [x] Add unit tests, and browser tests with a small stand-in backend, so they need no server
- [x] Add the rules test, and run all tests in CI
- [x] Let a local copy sign in to the dev backend. Its sign-in cookie got its own name in December (`admin_session_dev`)
- [x] A `/ui-parts` page that exists only when running locally

No current page changed: 57 pictures of every page at three sizes are identical before and after.

## Phase 2: Frame, login and home

- [x] Sidebar and phone menu; remove the top path and "Back" button
- [x] Login. Also fixed: a link to the login page could send someone to another site after signing in
- [x] Home
- [x] Pages for "not found" and for a crash (devportal had neither)

## Phase 3: Docs and changelog

- [x] Document reader, contents list and diagrams. Phones get a contents list too
- [x] Tech docs list, with search inside the documents. The search is kept in the address
- [x] Changelog list and release pages

## Phase 4: Services

- [x] Totals, table, filters and phone layout
- [x] Details side panel, add and edit form, delete dialog. Closing a changed form asks first

## Phase 5: Media engine

- [x] Page frame, totals, tabs in the address, production or dev switch
- [x] Queue, with its actions menu
- [x] Library and the shared file details
- [x] Recycle bin and Storage cleanup

This is the largest phase and the only one that can delete files, so it comes after the parts have been proven on the other pages. How files are uploaded, processed and deleted is not rewritten; only what is drawn around it changes.

## Phase 6: Smaller pages

- [x] Asset uploads. Load the list when the page opens: today it says "0" for the first minute, or until Refresh is pressed
- [x] Photo moderation
- [x] Framer components

## Phase 7: Clean up

- [x] Remove the old parts, Geist (Geist Mono stays for code and IDs), and unused files (`MediaUploadModal.tsx` and `storage.ts`, 365 lines)
- [x] Fix the lint problems in rebuilt files (68 in total today, 19 of them errors)
- [x] Update `CLAUDE.md`, which still says services are saved in the browser and that headings have no links

## Checks after every phase

- Type check, unit tests, browser tests and build pass.
- Every changed page is checked at 390, 820 and 1440 px, and with the keyboard only.
- Every delete is tested both ways: confirmed and cancelled.
- Media Engine is tested against the dev server, never production.
- You review the phase before the next one starts.

## Risks

| Risk                                                      | How it's handled                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A push to `main` is live at once                          | Only complete, reviewed phases are pushed. Vercel can return to the previous version        |
| A mistake in Media Engine deletes real files              | Tested on dev only; every delete asks first and names the server                            |
| Admin's and devportal's copied parts drift apart          | Same file names in both; replaced by the `@travingat/ui` package for the parts it covers    |
| New type styles break long tables or diagrams in the docs | All ten documents and every release page are opened and compared before Phase 3 is approved |
| Someone edits an old screen during the revamp             | Everyone works on `main`; the newest version is fetched at the start of every phase         |

## Decisions for you

| Question                                       | My recommendation                                                                              |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Ship Phase 0 now, before the redesign?         | Yes. The wrong delete message is live today                                                    |
| Copy admin's parts, or build a shared package? | Copy. A shared package means a new repo and release process for two internal apps              |
| Rename "Media Portal" to "Asset uploads"?      | Yes. It says what the page does, and the address stays the same                                |
| Keep a fixed-width font for code and IDs?      | Yes, only there. The design system has none, so this is the one font that doesn't come from it |

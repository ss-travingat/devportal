# devportal

Travingat's internal developer portal at `devportal.travingat.com`:

- **Media engine** (`/media-engine`): the queue, the media library, the recycle bin and storage cleanup
- **Asset uploads** (`/media-portal`): pictures for our sites and emails, each with a public address that stays the same
- **Photo moderation** (`/media-moderation`): where the automatic photo check stands, and its report
- **Services** (`/service-payments`): what we pay for, renewals and spend
- **Revenue and costs** (`/revenue-costs`): try out users, prices and media, and see what Travingat would earn and cost, or look at today's real numbers under Live data
- **Framer components** (`/framer-components`): try and download the code components of the Framer site
- **Changelog** (`/changelog`): what each release changed
- **Tech docs** (`/tech-docs`): architecture, data model, Media Engine, product flows, and the Runbook for outages, database restores and server moves. Sources are in [`src/docs/`](src/docs).

It is a thin Next.js client over the Django backend (`travingat-backend`), which owns all data.

## Run locally

```bash
bun install
bun dev            # http://localhost:3000
```

Set `BACKEND_URL` (default `http://127.0.0.1:8000`) and, for server-to-server calls, `DEVPORTAL_API_TOKEN`. Sign in at `/login` with an admin email and the 6-digit code it is sent; the session cookie is issued by the backend and shared with the admin dashboard.

```bash
bun run lint
bun run typecheck
bun run test         # unit tests
bun run test:e2e     # browser tests; stop `bun dev` first
bun run build
```

Every screen uses the Travingat design system: `src/design-system/` is an unchanged copy, `src/components/ui/` has devportal's own parts, and `/ui-parts` shows them all under `bun dev`. The rules are in [`CLAUDE.md`](CLAUDE.md#styling).

## Deploy

Hosted on **Vercel**. Pushing to `main` deploys; `.github/workflows/ci.yml` runs checks. Production env vars are set in the Vercel project.

## Editing docs

Add or edit a Markdown file in `src/docs/` with this frontmatter:

```yaml
---
title: Page title
description: One sentence for the docs index.
category: Overview | Architecture | Product | Operations
author: Travingat Engineering
updatedAt: YYYY-MM-DD
---
```

Mermaid diagrams go in ```` ```mermaid ```` blocks. In flowchart labels, use `\n` for line breaks. Headings have ids, so a link can go to a section: "9. Reports and appeals" is `#9-reports-and-appeals`. A unit test fails when a link between documents goes nowhere.

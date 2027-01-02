# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

`dev-portal` is Travingat's internal developer portal (`devportal.travingat.com`): a Next.js (App Router) app for monitoring the Media Engine pipeline, tracking service/cloud subscriptions and spend, and hosting technical documentation. It is a thin client/BFF in front of the sibling Django backend (`../backend`), not a standalone app — most data lives in and is mutated through that backend's API.

**Hosting:** unlike the other Travingat apps (Docker on the Contabo VPS), devportal is hosted on **Vercel**. `.github/workflows/ci.yml` only runs checks; deploys come from Vercel's GitHub integration. Production env vars (`BACKEND_URL`, `DEVPORTAL_API_TOKEN`, and for the Media Engine dev switch `DEV_DEVPORTAL_API_TOKEN`, optional `DEV_BACKEND_URL`) are set in the Vercel project.

## Commands

Package manager is bun (`bun.lock`).

- `bun dev` — start dev server (Next.js, Turbopack via config)
- `bun run build` — production build
- `bun start` — run production build
- `bun run lint` — ESLint (flat config: `eslint-config-next` core-web-vitals + typescript; the copied design system and Framer form are left out)
- `bun run typecheck` — `tsc --noEmit` (path alias `@/*` → `src/*`)
- `bun run test` — unit tests (Vitest, `tests/`)
- `bun run test:e2e` — browser tests (Playwright, `e2e/`) on desktop Chromium and iPhone WebKit. They start their own app and `e2e/stand-in-backend.mjs` on ports 3110 and 3111, so they never reach a real server. `next dev` allows one copy per folder: stop `bun dev` first.

CI (`.github/workflows/ci.yml`) runs all of them on every push, but Vercel does not wait for it: run them before pushing to `main`.

## Architecture

### Routing

Next.js App Router (Next 16, React 19) under `src/app/`. Pages: `/` (Home: failed jobs, renewals in the next 14 days, monthly spend and the latest release), `/login`, `/signin`, `/service-payments` (subscriptions), `/revenue-costs` (the revenue and cost simulator, and today's real numbers), `/media-portal` (Asset uploads), `/framer-components` and `/framer-components/[slug]`, `/media-engine` and `/media-engine/[id]`, `/media-moderation` (status and steps of the photo check from `src/lib/moderation.ts`, and "Download report": a PDF made in the browser by `src/lib/moderation-report.ts` with the test totals, findings and rules from the same file), `/tech-docs` and `/tech-docs/[slug]`, `/changelog` (Releases / Unreleased tabs, search, filters, pages, all kept in the URL) and `/changelog/[version]`, `/policies` (Terms and privacy: every version of both with its text, from the backend's `GET /api/internal/devportal/policies`; any admin writes the next one as a draft, a super admin publishes it. `src/lib/policy-backend.ts` checks for the super admin against production itself, because Dev never gets the person's session; `src/lib/policy-pdf.ts` makes the PDF in the browser; `PolicyReader.tsx` shows a version over the whole window like a PDF reader, and `Pages.tsx` beside it lays the text on A4 pages by moving what a page break would cut; `src/components/policies/pastedText.ts` turns text pasted from Google Docs or Word into Markdown).

### Backend integration

The app talks to the Django backend at `BACKEND_URL` (env, defaults to `http://127.0.0.1:8000`):

- `src/lib/backend-client.ts` (`backendFetch`) is the shared fetch wrapper used by most `/api/media-engine/*` route handlers. It forwards the browser's `admin_session`/`cms_session` cookies to Django when present, and otherwise falls back to a static `Authorization: Bearer ${DEVPORTAL_API_TOKEN}` for server-to-server calls. It also special-cases `/api/media` to avoid a 301 (Django router trailing-slash redirect).
- **Production / Dev switch** (`ServerSwitch` and `ServerNotice` in `src/components/ui`, with `src/lib/use-server.ts`; on Media engine, `/media-engine/[id]`, Asset uploads and Terms and privacy): the `devportal_media_env` cookie (`src/lib/media-env.ts`). When it is `dev`, `backendFetch` sends only the paths in `DEV_SWITCHABLE_PATHS` (`/api/media`, `/api/internal/devportal/media`, `/api/internal/devportal/policies`, `/api/profiles/orphans`, `/api/upload/presign`) to `DEV_BACKEND_URL` (default `https://dev-api.travingat.com`) with `Bearer DEV_DEVPORTAL_API_TOKEN` (dev's own `DEVPORTAL_API_TOKEN`, from the dev server's `env/backend.env`), and never forwards the production `admin_session` there. `src/proxy.ts` still checks that session against production first. Sign-in, the session check and Service Payments always use production. Without `DEV_DEVPORTAL_API_TOKEN` dev calls answer 503. The same switch is on the Framer component previews (`src/components/framer/ComponentPreview.tsx`; the component is drawn outside `ds`, so it looks as it does on Framer): those call the app from the browser, so it picks `APP_URLS[env]` (`app.travingat.com` or `dev.travingat.com`) instead; the waitlist bars get `apiUrl`, Get Featured gets the optional `appUrl` prop (default production, so the Framer site is unchanged). On Production, anything submitted there is real.
- Sign-in is an emailed 6-digit code, two steps: `src/app/api/admin/login/request-code/route.ts` and `.../verify/route.ts` forward to Django's `/api/admin/login/request-code` and `/api/admin/login/verify` through `src/lib/admin-login-proxy.ts`, which relays Django's `Set-Cookie` (the `admin_session` cookie, stripped of `Domain=`) and `Retry-After` back to the browser — this cookie is the actual auth session, issued by Django (backend `admins` app, 7 days, server-side), not by Next.js. The `/login` page (`src/app/login/page.tsx`, also served at `/signin`) asks for the email, then the code in six boxes; its `?next=` only accepts same-site paths (`src/lib/safe-next.ts`, also used by `src/proxy.ts`).
- Most routes under `src/app/api/media-engine/**` and `src/app/api/subscriptions/**` are proxy/BFF handlers: they accept the Next.js request, call the Django backend via `backendFetch`, and reshape/relay the response (with graceful offline fallbacks, e.g. `is_offline: true` when the backend is unreachable).
- `src/app/api/docs/route.ts` is the one exception that is _not_ backend-proxied: it serves the Markdown files in `src/docs/` (`src/lib/docs.ts` reads them). The `/tech-docs` pages read the files themselves when devportal is built; only the search inside the documents uses the route (`?parts=1`, searched in the browser by `src/lib/docs-search.ts`).

### Auth

The cookie's name comes from `src/lib/admin-session-cookie.ts`: `admin_session`, or `admin_session_dev` for a local copy with `BACKEND_URL=https://dev-api.travingat.com`.

Custom cookie-based session, not NextAuth/JWT-in-this-app. `src/proxy.ts` (Next.js 16's proxy/middleware convention) gates almost all routes: it checks for the `admin_session` cookie (set by Django on successful login), allows `/api/admin/*` and `/api/health` through unauthenticated, allows `/login` and `/signin`, and otherwise redirects unauthenticated page requests to `/login?next=...` or returns 401 JSON for API requests. `/logout` clears the cookie for both the apex domain (`.travingat.com`) and the current host.

### State management & data fetching

- Server-ish data (media engine stats, queue, assets, subscriptions) is fetched through the Next.js API routes above; `@tanstack/react-query` (wired up in `src/components/Providers.tsx`, a client component wrapping the app in `layout.tsx`) is used for client-side caching/refetching of that data.
- Services (`/service-payments`, `components/services/`) are saved in the backend through `src/app/api/subscriptions/**`. Only which groups are closed is kept in the browser. `?service=<id>` opens one.
- Revenue and costs (`/revenue-costs`, `components/simulator/`): `inputs.ts` has every number with its name, start value and limits (eight are always shown, the rest folded away; keep the words plain, the readers aren't engineers), `model.ts` the calculations. What we pay each month comes from Services, without Cloudflare's own bill: storage and requests are worked out. What was changed is in the address. Keep `tests/lib/simulator.test.ts` passing: it checks the results against Ravi's calculator. `?view=live` is Live data (`LiveView.tsx`, `usage.ts`): real counts from the backend's `GET /api/internal/devportal/usage` (always production) and what Services says we pay. Never show an estimate there; what we can't measure is listed under "Not available yet". `today()` fills the simulator with what is really known.
- Media engine (`/media-engine`, `components/media-engine/`): `?tab=library|bin|cleanup`, filters, page and `?file=<id>` are in the address. `useEngine.ts` has every request, `questions.ts` every confirmation (each names the server and says what is deleted). An API answer marked `is_offline` is an error, never numbers. Never export something named `then` from a module: importing it waits forever.
- `src/types/` holds the shared TypeScript types (`subscription.ts`, `media.ts`, `docs.ts`) used across components, routes, and lib code.

### Key directories under `src/`

- `app/` — routes and route handlers (App Router)
- `components/` — shared UI; `components/shell/` is the frame around every page (sidebar, phone menu; the links are in `nav.ts`); `components/media-engine/` holds the Media engine's tabs, and `FileDetails`, shown in the side panel and on a file's own page
- `lib/` — `backend-client.ts` (Django fetch wrapper), `use-address.ts` (search, filters and pages kept in the address), `use-server.ts` (the Production / Dev switch), `media-utils.ts`, `validations/subscription.ts`
- `docs/` — Markdown source files (with frontmatter: `title`, `description`, `category`, `author`, `updatedAt`) rendered at `/tech-docs/[slug]` by `components/ui/doc/DocText` (+ `components/docs/Diagram` for Mermaid diagrams). These are the team's source of truth for the whole platform: `0-Tech-Stack-Glance`, `Techstack` (architecture: services, data, jobs, security), `Servers-and-Network` (the three servers, Cloudflare, WireGuard, firewalls, Media Engine placement, monitoring, deploys), `Data-Model`, `Media-Engine`, `Explorer-Cards`, `Get-Featured`, `Waitlist`, `Admin-Platform`, `Runbook` (outages, DB restore, server moves). `docs/changelog/` holds the production changelog, one file per version plus `unreleased.md`, shown at `/changelog` (parsed by `src/lib/changelog.ts`; format and release steps in the Runbook, section 5): add a file with each release tag. All were re-verified against the code on 2026-11-09 — when backend/landing/admin behaviour changes, update the matching page and its `updatedAt`. Authoring notes: headings get an `id` ("9. Reports and appeals" is `#9-reports-and-appeals`), and `tests/lib/docs.test.ts` fails when a link between documents goes nowhere; in Mermaid flowchart labels use `\n` for line breaks (not `<br/>`), matching the existing diagrams. `\n` does not work in `sequenceDiagram` messages or `stateDiagram` labels (it shows literally): keep those on one line, or use a flowchart.
- `types/` — shared TS types

### Styling

Tailwind CSS v4 via the Turbopack loader (`@tailwindcss/turbopack`, configured in `next.config.ts` for `globals.css` only: as `*.css` it breaks CSS modules), icons from `lucide-react`.

Every screen uses the Travingat design system (the audit and the plan of the move: `docs/design-system-revamp.md`):

- `src/design-system/` is an unchanged copy of the `design-system` repo's primitives and theme. Never edit it; update it with `node scripts/sync-design-system.mjs <clean checkout>`.
- `src/components/ui/` has devportal's own parts built from those primitives; most are copies of admin's (`index.ts` lists them). `ui/doc` has the document reader, contents list and diagram frame.
- Put `className="ds"` on the outermost element: it switches the theme on for what is inside. Colours come from theme variables only; no emojis, no `alert`/`confirm`. `tests/design-system/rules.test.ts` checks the folders listed in it: add each new one.
- Text is in Inter. Geist Mono is only for code, commit numbers and file IDs (`--font-code`).
- `/ui-parts` shows every part, only under `bun dev`.

### Relation to other repos

Sibling repo `../backend` is a Django project (apps: `core`, `users`, `admins`, `profiles`, `waitlist`, `media_engine`, `devportal`, `system`) that owns the actual data and business logic (accounts, profiles and Explorer Cards, media processing pipeline, waitlist). This devportal app is purely an internal admin/ops client for it — treat Django as the source of truth and this repo's API routes as a proxy/auth layer, not a separate data layer (aside from the docs).

## Notes

- `AGENTS.md` in this repo is Next.js's auto-generated boilerplate (regenerated by `next dev` from `node_modules/next/dist/server/lib/generate-agent-files.js`), not project-specific guidance — ignore it.
- No `.cursor/rules/`, `.cursorrules`, or `.github/copilot-instructions.md` exist in this repo.

## Git Commit Rules

- Never add AI attribution to commit messages.
- Never add Co-Authored-By trailers.
- Never add Generated with Claude Code.
- Never add Claude-Session trailers.
- Keep commit messages clean and conventional.

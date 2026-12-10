# AGENTS.md

Read this first. It is the source of truth for how to work in this repo. Keep it under about 250 lines; link to `docs/` for anything longer.

## What this is

SignLite is a zero-network, browser-only PDF signing web app and offline PWA for single-document and batch signing without uploading files to any server. Everything—rendering, flattening, ZIP assembly, signature library, and reload-safe work history—runs locally in the browser with `connect-src 'none'` CSP enforcement. What matters most right now is executing the v2 **Atelier Paper** redesign and hardening backlog (`docs/specs/v2-atelier-redesign-and-hardening.md`), followed by the real-document gauntlet and 30-day daily-driver test.

## Stack

- **App:** React 18, TypeScript 5.9 (`strict: true`), Vite 7, Tailwind CSS 3.4, Zustand 5
- **PDF & ZIP:** `pdfjs-dist` 4.10 (client rendering), `pdf-lib` 1.17 + `@pdf-lib/fontkit` (flattening & subsetted Unicode font embedding), `fflate` (ZIP in Web Worker)
- **Persistence & Offline:** IndexedDB via `idb` 8, Web Locks API (multi-tab ownership/maintenance), custom production-only Service Worker (`scripts/pwa-build.mjs`)
- **Testing & Hosting:** Vitest 4 + Testing Library + `fake-indexeddb`, Playwright (Chromium + WebKit mobile emulation), static hosting on Cloudflare Pages (exact CI artifact deploy, zero backend/auth/analytics)
- **Runtime engines:** Node.js `^24.0.0 || ^26.0.0`, npm `^11.0.0`

## Map

- `src/App.tsx` — top-level shell, view routing (`dropzone`, `queue`, `editor`), runtime readiness, session lifecycle
- `src/stores/session.ts` — sole Zustand adapter to `WorkSessionEditor` and `BatchSigning` factory
- `src/lib/` — domain engine (`workSessionEditor.ts`, `batchSigning.ts`), session lifecycle/ownership, limits, `strings.ts`
- `src/pdf/` — PDF.js rendering (`render.ts`, `runtime.ts`), affine coordinate transforms (`coords.ts`), text layout (`textLayout.ts`), flattening (`flatten.ts`), action sanitization (`exportPolicy.ts`), generated resident assets (`generated/`)
- `src/db/` — IndexedDB schema (`schema.ts`), Signature Library CRUD + backup import/export (`signatures.ts`), revision-checked session history (`history.ts`), coordinated data clearing (`localData.ts`)
- `src/components/` — `DropZone.tsx`, `queue/`, `editor/`, `library/`, `batch/`, `ui/`
- `src/workers/flatten.worker.ts` — resident batch flatten + ZIP worker
- `src/pwa/` — offline service-worker registration and install controls
- `scripts/` — production artifact verification, deploy gate check, PWA precache manifest builder, asset/font generators
- `tests/unit/` & `tests/e2e/` — Vitest unit tests (389+) and Playwright E2E specs (55+)
- `prototypes/` — interactive HTML design prototypes (`atelier-paper.html` is the chosen v2 visual reference)
- `docs/` — design system (`design.md`), glossary (`GLOSSARY.md`), ADRs (`adr/`), specs (`specs/`), tickets (`tickets/`), release acceptance & daily-driver log

## Commands

> **Verification note (2026-12-09):** Commands below match `package.json` and `.github/workflows/ci.yml` and were **verified locally** on Node `v24.22.3` + npm `11.19.1` (fnm picks 24 in this repo via `.node-version` + `--use-on-cd`). Exceptions: `npm run dev` not exercised this session; `npx prettier --check .` fails on ~191 files repo-wide (pre-existing style divergence, not from recent changes); touch-webkit E2E fails locally for missing WebKit system libraries — CI installs them via `playwright install --with-deps`, where it remains to be confirmed.

| Task | Command | Status |
|---|---|---|
| Install | `npm ci` | verified locally 2026-12-09 (Node 24.22.3 + npm 11.19.1) |
| Run locally | `npm run dev` | not exercised this session |
| Test (all unit) | `npm test -- --maxWorkers=2` | verified locally 2026-12-09 (403/403) |
| Test (one file) | `npx vitest run tests/unit/<file>.test.ts` | verified locally 2026-12-09 |
| Test (E2E) | `npm run test:e2e` | verified locally 2026-12-09 (desktop + touch Chromium; touch-webkit needs CI's system deps) |
| Lint | `npm run lint` | verified locally 2026-12-09 |
| Format | `npx prettier --check .` | fails repo-wide (~191 files, pre-existing divergence) |
| Type check | `npm run typecheck` | verified locally 2026-12-09 |
| Build | `npm run build` | verified locally 2026-12-09 |
| Verify artifact | `npm run verify:production` | verified locally 2026-12-09 (82 KiB initial JS gzip) |
| Security audits | `npm run audit:runtime` and `npm run audit:tooling` | verified locally 2026-12-09 (0 vulnerabilities) |

## Conventions

- **Zero-network invariant:** No `fetch`/`XMLHttpRequest` to external origins, no CDN assets, no analytics, no telemetry. Document CSP must keep `connect-src 'none'`.
- **Single mutation seam:** Only `src/stores/session.ts` may import `src/lib/workSessionEditor.ts`; production code must never touch `sessionStoreTestHarness` or `MutationLease` directly (enforced by `tests/unit/architecture-boundary.test.ts`).
- **Immutable snapshots:** Signature/initials Placements reference content-addressed snapshots inside the Work Session so deleting a library item never breaks open sessions.
- **Coordinate accuracy:** Store all Placements in normalized viewer coordinates (`0..1`) and invert PDF.js scale-1 viewport transforms via `src/pdf/coords.ts` during export so rotated/cropped pages stay within 1 PDF point.
- **Quiet-utility copy:** Keep all user-facing strings in `src/lib/strings.ts`. Terse, factual, calm—no exclamation marks, no "Oops!", no hardcoded UI strings in components.
- **Design system:** Follow `docs/design.md` (**Atelier Paper**). Use semantic Tailwind tokens (`bg-mist`, `bg-surface`, `text-ink`, `text-quiet`, `text-accent`, etc.)—never raw Tailwind slate/violet palette classes.
- **Domain vocabulary:** Use exact terms from `docs/GLOSSARY.md` (`Work Session`, `Signature Library`, `Placement`, `Placement Preset`, `Page Anchor`, `Batch Signing`, `Signed Document`).
- **Offline SW safety:** Never add `skipWaiting()` or `clients.claim()` to the service worker; updates wait until all tabs close so an active signing session is never reloaded. Never cache user PDFs or signature data in Cache Storage.

## Boundaries

Never do these without a human's explicit yes:

- Merge to the `main` branch.
- Deploy to Cloudflare Pages, touch production credentials/secrets, or run a second hosting build that bypasses the verified CI artifact.
- Add a backend, authentication, payment provider, analytics, or external network dependency.
- Edit or break IndexedDB backwards compatibility without an explicit version migration plan (`MIN_COMPATIBLE_DB_VERSION` in `src/db/schema.ts`).
- Add, remove, or upgrade a dependency without running `vet-dependency` and verifying `npm run audit:runtime` / `npm run audit:tooling`.
- Commit secrets, credentials, or personal/confidential PDFs.
- Weaken `public/_headers` CSP, `src/pdf/exportPolicy.ts` fail-closed limits, or zero-network E2E assertions.

## Decisions

- [ADR 0001: Work Session owns signing consistency](docs/adr/0001-work-session-owns-signing-consistency.md)
- [ADR 0002: Guarded session persistence keeps full-record shape](docs/adr/0002-session-persistence-ownership.md)
- [ADR 0003: Browser beta data and export policy](docs/adr/0003-browser-beta-data-and-export-policy.md)
- [ADR 0004: Atelier Paper redesign, batch UX & Shipwright workflow](docs/adr/0004-atelier-paper-redesign-and-batch-ux.md)

## Shipwright settings

- Specs live in: `docs/specs/`
- Tickets live in: `docs/tickets/` (local markdown files, grouped by feature folder)
- Decisions live in: `docs/adr/`
- Glossary: `docs/GLOSSARY.md`
- Design system: `docs/design.md` (interactive reference: `prototypes/atelier-paper.html`)
- Handoffs and retros: `docs/handoffs/`, `docs/retros/`
- Main branch: `main`
- Sync style: rebase
- Agents may merge their own PRs: no
- Parallel lanes: up to 3

## Lessons

- Do not bundle duplicate PDF assets: `src/pdf/render.ts` serves CMaps/standard fonts from `src/pdf/generated/pdfAssets.ts` and the worker from `src/pdf/workerSource.ts` (`?raw`), so `vite-plugin-static-copy` and `?url` worker preloads only ship dead duplicate files. (2026-12-07)
- Always scale DOM text previews (`PlacedTextBody` and inline text editor) by viewport `scale`, because `PlacementLayer` scales box dimensions without a CSS `transform` on the overlay. (2026-12-07)
- Never scan the `sessions` object store directly for retention cleanup (`openCursor()` deserializes every stored PDF `ArrayBuffer`); use the `by-updated-at` index with an upper-bound key range instead. (2026-12-07)
- Native HTML5 drag-and-drop protects `dataTransfer.getData` during `dragover`; gate on `dataTransfer.types` in `dragover` and read payloads only inside `drop`. (2026-10-03)
- Keep `prototypes` in `eslint.config.js` ignores so static HTML/JS design explorations do not break `npm run lint`. (2026-12-07)
- CI is the only authoritative touch-webkit verdict: a local WebKit that merely launches (shimmed libs in `~/.cache/ms-playwright`) still fails layout-sensitive mobile-touch specs from missing system dependencies; CI's `playwright install --with-deps` run passed 63/63. (2026-12-10)

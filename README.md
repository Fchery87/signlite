# SignLite

SignLite is a browser-based PDF editor that adds visible signatures, initials, text, and dates.

It is designed for fast single-document signing and batch signing without uploading files to a server. Documents, signatures, and work history stay local to the browser.

Visible signatures are not certificate-backed digital signatures. SignLite does not verify signer identity or provide a signing audit trail. Export removes identified JavaScript and Launch actions in supported PDF structures but is not comprehensive sanitization. Editing can invalidate existing digital signatures.

## Requirements

- Node.js 24 for CI, or Node.js 26 for supported development
- npm 11

## Current status

- **Workflow:** SignLite uses the **Shipwright** delivery workflow. Start at [`AGENTS.md`](AGENTS.md) for commands, conventions, boundaries, and active work.
- **v1 baseline (shipped in repo):** Zero-network client-side PDF rendering/flattening, persistent signature library with JSON export/import, single-doc & worker-based batch ZIP signing, multi-tab IndexedDB durability, mobile touch editing, pen-pressure capture, and an installable offline PWA. See [`docs/release-acceptance.md`](docs/release-acceptance.md) for verified test evidence and explicit emulation boundaries.
- **v2 active backlog (Atelier Paper redesign & hardening):**
  - Design system: [`docs/design.md`](docs/design.md) (**Atelier Paper** — interactive prototype at [`prototypes/atelier-paper.html`](prototypes/atelier-paper.html), comparison hub at [`prototypes/index.html`](prototypes/index.html))
  - Architecture decision: [`docs/adr/0004-atelier-paper-redesign-and-batch-ux.md`](docs/adr/0004-atelier-paper-redesign-and-batch-ux.md)
  - Specification: [`docs/specs/v2-atelier-redesign-and-hardening.md`](docs/specs/v2-atelier-redesign-and-hardening.md)
  - Tickets: [`docs/tickets/v2-atelier-redesign/`](docs/tickets/v2-atelier-redesign/) (Tickets `01`–`07`)
- **Tech stack:** React 18 + Vite 7 + TypeScript + Tailwind CSS + Zustand + `pdfjs-dist` + `pdf-lib` + `@pdf-lib/fontkit` + `fflate` + IndexedDB (`idb`) + Vitest + Playwright
- **Storage & qualification notes:** Browser emulation and synthetic pen input do not qualify physical phones/tablets, real styluses, or OS install UI. Browser storage can be evicted—keep signature backups and downloaded documents.

Key documentation:

- [`AGENTS.md`](AGENTS.md) — source of truth for agents, commands, boundaries, and Shipwright settings
- [`docs/GLOSSARY.md`](docs/GLOSSARY.md) — canonical domain terminology
- [`docs/design.md`](docs/design.md) — **Atelier Paper** design system
- [`docs/specs/v2-atelier-redesign-and-hardening.md`](docs/specs/v2-atelier-redesign-and-hardening.md) — active v2 spec
- [`docs/adr/`](docs/adr/) — architecture decision records (`0001`–`0004`)
- [`docs/release-acceptance.md`](docs/release-acceptance.md) — qualification evidence & owner gates

## Implemented so far

- Zero-network client-side app shell with CSP
- PDF loading and rendering with bundled pdf.js worker/assets
- Drag-and-drop PDF intake with validation
- Signature library with:
  - draw
  - type
  - upload
  - rename/delete
  - export/import
- Page thumbnails and zoomable editor
- Placement layer for:
  - signatures
  - initials
  - date stamps
  - text boxes
- Single-document flatten and download
- Autosave and session restore
- Document queue with row-menu template copying, editor placement, and batch download (not separate batch/apply-to-all panels)
- Batch worker-based flattening and ZIP download
- Keyboard shortcuts and accessibility improvements
- End-to-end zero-network, sign-flow, and batch-flow tests

## Install and use offline

Serve a production build over HTTPS (or localhost), then wait for **Ready to launch offline**. This caches only public app resources. PDFs and signatures remain in the existing local Work Session/library storage, not the app cache. You can then reopen the app offline and open or restore documents.

Use **Install app** when your browser offers it. On iPhone/iPad, open the app in Safari and use Share > Add to Home Screen. Updates wait until all SignLite tabs are closed, so an active signing session is never forcibly reloaded. If app resources are evicted, reconnect and use **Retry offline setup**. Browser storage is not a backup.

## Project structure

```text
signlite/
├── AGENTS.md              Shipwright context file (commands, rules, boundaries)
├── docs/
│   ├── adr/               Architecture decision records (0001–0004)
│   ├── specs/             Feature specs with testable acceptance criteria
│   ├── tickets/           Vertically sliced Shipwright tickets
│   ├── design.md          Atelier Paper design system specification
│   └── GLOSSARY.md        Canonical domain vocabulary
├── prototypes/            Interactive HTML design prototypes (Atelier Paper, etc.)
├── public/                Static assets (fonts, favicon, icons, _headers, manifest)
├── scripts/               Artifact verification, PWA build, deploy gate, generators
├── src/
│   ├── components/        UI, editor, library, queue, and batch features
│   ├── db/                IndexedDB schema, signatures, history, local data
│   ├── lib/               WorkSessionEditor, batch signing, lifecycle, strings
│   ├── pdf/               PDF runtime, coords, text layout, flatten, export policy
│   ├── pwa/               Offline service worker registration & install controls
│   ├── stores/            Zustand session store adapter
│   └── workers/           Resident batch flatten + ZIP worker
├── tests/
│   ├── e2e/               Playwright flows (Chromium + WebKit mobile)
│   └── unit/              Vitest unit tests
└── .github/workflows/     CI and verified-artifact Cloudflare Pages deploy
```

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Start the dev server

```bash
npm run dev
```

### 3. Build for production

```bash
npm run build
```

### 4. Preview the production build

```bash
npm run preview
```

## Available scripts

```bash
npm run dev        # start Vite dev server
npm run build      # typecheck + production build
npm run preview    # preview built app
npm run typecheck  # TypeScript checks
npm run lint       # ESLint
npm run test       # Vitest
npm run test:e2e   # Playwright end-to-end tests
npm run verify:production # verify build and write an external artifact receipt
npm run audit:runtime # block moderate-or-higher runtime advisories
npm run audit:tooling # block high-or-higher tooling advisories
```

## Testing

Unit and end-to-end coverage currently includes:

- file intake validation
- session/history restore
- coordinate conversion
- placement interactions
- PDF flattening
- batch worker ZIP flow
- full sign flow
- full batch flow
- zero-network assertions

Run everything locally:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```

## Privacy model

SignLite is built around a strict local-first model:

- no backend
- no auth
- no analytics
- no telemetry
- no runtime network dependency during signing flows

The app ships bundled assets locally and uses a strict CSP to support the zero-network goal.

IndexedDB records have no application-level encryption. Browser-profile access, extensions, malware, or compromised same-origin code are outside this privacy guarantee. Library exports are plain JSON with PNG bytes and are not full-session backups.

Seven-day inactivity retention is best-effort cleanup while the app runs, not guaranteed deletion while the browser is closed. Active sessions are preserved. Persistent clearing requires browser lock support. Close and reload all SignLite tabs after a release before using the updated maintenance protocol.

The exact verified artifact is published through Cloudflare Pages only after successful CI and production environment approval. See `docs/launch-notes.md`. Do not run a second hosting build that bypasses verification.

## Active v2 backlog & remaining owner gates

Work is now tracked through Shipwright specs and tickets rather than the legacy v1 roadmap checklist:

- **Engineering tickets (`docs/tickets/v2-atelier-redesign/`):**
  - `01` — Clean up dead code, deduplicate PDF assets & worker, convert fonts to `.woff2`, index retention scans
  - `02` — Adopt **Atelier Paper** design tokens, shell, privacy verification modal & copy hygiene
  - `03` — Fix editor WYSIWYG zoom scaling, multiline text, custom dates & check/cross stamps
  - `04` — Upgrade signature capture (Bézier smoothing, ink colors, upload white-background removal)
  - `05` — Single-PDF fast path, non-blocking runtime warmup & existing digital-signature detection
  - `06` — Variable-length batch workflow strip, Last-Page anchoring & reusable Placement Presets
- **Owner-only release gates (`07`):**
  - Live Cloudflare Pages deployment & header verification (`docs/launch-notes.md`)
  - Real 10-document founder gauntlet & target-hardware timing (`docs/release-acceptance.md`)
  - 30-day daily-driver log (`docs/daily-driver-log.md`)

## License

See `LICENSE` and `THIRD_PARTY_NOTICES.md`. The owner remains responsible for confirming the intended application license before release.

# Product Roadmap — SignLite (Historical v1 Checklist)

> **Superseded by Shipwright workflow (2026-12-07):** Active planning, specs, and executable tickets now live under the **Shipwright** workflow configured in [`AGENTS.md`](../AGENTS.md):
> - Decision record: [`docs/adr/0004-atelier-paper-redesign-and-batch-ux.md`](adr/0004-atelier-paper-redesign-and-batch-ux.md)
> - Active v2 spec: [`docs/specs/v2-atelier-redesign-and-hardening.md`](specs/v2-atelier-redesign-and-hardening.md)
> - Active tickets (`01`–`07`): [`docs/tickets/v2-atelier-redesign/`](tickets/v2-atelier-redesign/)
> - Design system: [`docs/design.md`](design.md) (**Atelier Paper**, prototype at [`prototypes/atelier-paper.html`](../prototypes/atelier-paper.html))
>
> The original 41-task v1 checklist below is retained as historical build context. Do not add new tasks here; cut Shipwright tickets under `docs/tickets/` instead.

**Historical v1 status:** 36/41 checklist entries checked (5 owner/manual validation tasks carried into Ticket `07`).
**Current workflow:** Shipwright — v2 Atelier Paper Redesign & Hardening (`docs/tickets/v2-atelier-redesign/`)

## Mobile and installable offline extension, 2026-11-02

The [mobile design](plans/2026-11-02-mobile-pwa-design.md) adds touch editor sheets, fit-to-width pages and safe-area controls, full-screen signature drawing with pen-pressure/fallback strokes and pointer cancellation, and a production-only versioned offline app shell with install guidance. Status: implemented, with Chromium/WebKit phone-emulation evidence in [release acceptance](release-acceptance.md). This extension is separate from the original 41-task checklist. Physical-device and OS-install qualification remain independent acceptance tasks.

TASK-041's PWA-free/no-manifest decision below is preserved as historical completion context and is superseded by this extension. Current batch UI is the [document queue](../src/components/queue/DocumentQueue.tsx), [template row-action dialog](../src/components/queue/TemplateApplyDialog.tsx), and [editor](../src/components/editor/EditorView.tsx), not separate batch panels. See [release acceptance](release-acceptance.md) for required evidence. Emulation does not qualify real devices/styluses, OS install UI, or broader browsers.

## Browser hardening qualification, 2026-11-01

The approved plan is `docs/plans/2026-11-01-browser-app-hardening-implementation.md`. SignLite remains a hosted browser app, with a controlled desktop-Chromium beta as the initial qualification scope. Exact artifact deployment, bundled PDF-resource adapters, restricted action removal, PNG import validation, and coordinated retention/clearing are tracked separately from the original feature checklist. See `docs/release-acceptance.md` for actual current results, not historical checkmarks.

The founder document gauntlet, target-hardware measurements, live hosting, screen-reader pass, and genuine 30-day use remain owner gates. This work does not authorize deployment or real browser-data deletion. Close/reload older SignLite tabs before the maintenance protocol rollout. New library backups contain signature images and metadata only, not complete PDF Work Sessions.

## Build Philosophy

1. **Each phase ships something usable.** No phase leaves the app broken. After any phase, you can run `npm run dev` and demo what exists.
2. **Infrastructure before features.** Phase 0 sets up the stack, the zero-network guarantee, and the persistence layer so feature work is fast and clean.
3. **Magic moment first.** Batch signing — the reason this product exists — lands by the end of Phase 2, not in polish.
4. **Test as you go.** Every task's Notes end with a verification step. The zero-network Playwright check runs from Phase 0 onward.
5. **Progressive enhancement.** Simplest working version first (single doc, main-thread flatten), then layer on (batch, worker, zip).
6. **Review before proceeding.** Push each completed phase as a PR (`phase-{N}/{slug}`) and let a review agent (e.g. CodeRabbit) review before starting the next phase. If not using GitHub, at minimum run the full test suite and a manual smoke of the phase goal before moving on.
7. **Zero requests is a test, not a promise.** (Product-specific.) Any task that adds an asset must bundle it locally. The network assertion failing is a build-stopping event.
8. **The founder is the acceptance test.** (Product-specific.) Phase goals are verified against the founder's real documents, not synthetic samples.

## Phase 0: Foundation & Zero-Network Shell

> **Goal:** A running static app shell with the full toolchain, bundled PDF assets, IndexedDB layer, CSP, and a passing zero-network test — no features yet, but every later task builds on a working, private-by-construction foundation.

**Reference sections — read these before starting this phase:**
- PRD: § 2 Technical Architecture (all subsections, especially Stack Integration Guide and Repository Structure), § 3 Data Model, § 7 Non-Functional Requirements > Security
- Vision: § 3 Product Strategy > Product Principles
- Design: `docs/design.md` — **does not exist yet**; see TASK-002

**Phase prompt — give this to your coding agent:**
> "Read docs/product-roadmap.md and find Phase 0. Then read only the Reference sections listed above from docs/prd.md and docs/product-vision.md. Continue from the first unchecked task. After each task, mark it complete in the roadmap and update the Status line. When all tasks are done, create a branch `phase-0/foundation-and-zero-network-shell`, commit, push, and open a PR for review."

- [x] **TASK-001** — Scaffold the project: Vite + React + TypeScript (strict), Tailwind CSS, ESLint (typescript-eslint + react-hooks), Prettier, Vitest, Playwright.
  Files: `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `.eslintrc`/flat config, `.prettierrc`
  Notes: `npm create vite@latest` React-TS template, then add the rest. TypeScript `strict: true`. Verify: `npm run dev` serves a blank app; `npm run build` succeeds; lint and `vitest run` pass empty.

- [x] **TASK-002** — Record that visual tokens are TBD and stub a neutral token layer so styling work isn't blocked.
  Files: `src/index.css`, `tailwind.config.ts`
  Notes: `docs/design.md` does not exist — the founder should run the **Design System** skill (brand direction: quiet utility, Linear/Raycast restraint) before or during Phase 3. Until then, define placeholder Tailwind theme values (one neutral gray scale, one accent, system font stack) in one obvious place so a later token swap is a single-file change. Verify: a sample element renders with the placeholder tokens.

- [x] **TASK-003** — Add the CSP meta tag and the zero-network Playwright test.
  Files: `index.html`, `tests/e2e/zero-network.spec.ts`, `playwright.config.ts`
  Notes: CSP per PRD § Security: `default-src 'self'; connect-src 'none'; worker-src 'self' blob:; img-src 'self' data: blob:; font-src 'self'; style-src 'self' 'unsafe-inline'`. Playwright test: load the app, record all requests after load completes, assert none occur during a 3-second idle (extend this test in later phases to cover a full sign flow). Verify: test passes against `vite preview`.

- [x] **TASK-004** — Integrate pdf.js with locally bundled worker, cmaps, and standard fonts.
  Files: `src/pdf/render.ts`, `vite.config.ts`, `public/cmaps/` + `public/standard_fonts/` (via plugin)
  Notes: PRD § Stack Integration Guide items 1 and 3. Use `vite-plugin-static-copy` for cmaps/standard_fonts; worker via `?url` import. Implement `loadDocument` (throwing typed `encrypted`/`corrupt` errors) and `renderPage` with devicePixelRatio handling. Verify: a hardcoded test PDF in a scratch route renders crisply; zero-network test still passes.

- [x] **TASK-005** — Set up the IndexedDB layer: schema, migrations, and the three facades.
  Files: `src/db/schema.ts`, `src/db/signatures.ts`, `src/db/history.ts`
  Notes: Database `signlite` v1 with `signatures`, `sessions`, `prefs` stores and indexes per PRD § 3 Data Model. Facade signatures per PRD § 4. Call `navigator.storage.persist()` on first signature save. Handle IndexedDB-unavailable (private window) by falling back to an in-memory implementation behind the same facade. Verify: Vitest round-trip test (save asset → list → delete) using `fake-indexeddb`.

- [x] **TASK-006** — Create the Zustand session store and app view-state skeleton.
  Files: `src/stores/session.ts`, `src/App.tsx`
  Notes: State shape mirrors `WorkSession`/`SessionDocument`/`Placement` from PRD § 3. Actions: addDocuments, removeDocument, reorderDocuments, addPlacement, updatePlacement, removePlacement, setSelection. App switches between DropZone view (no docs) and Editor view (≥1 doc). Verify: unit test store actions; app renders DropZone by default.

- [x] **TASK-007** — Build the coordinate conversion module with exhaustive unit tests.
  Files: `src/pdf/coords.ts`, `tests/unit/coords.test.ts`
  Notes: Normalized (0–1, top-left) ↔ screen pixels (given viewport scale + DPR) ↔ PDF points (bottom-left, y-up) per PRD § Stack Integration Guide item 2. This module is the correctness heart of the product — test round-trips, edge clamping, and varying page sizes. Verify: `vitest run` green.

- [x] **TASK-008** — Centralize UI copy in the quiet-utility voice.
  Files: `src/lib/strings.ts`
  Notes: All strings from PRD § 8 and § 11 (drop prompts, every error message, confirms, toasts), keyed by `SignliteError` codes where applicable. Follow the DO column of the voice table in `docs/product-vision.md` § Voice & Tone. Verify: file exports typed constants; no other file will hardcode user-facing strings (enforce by convention note in the file header).

- [x] **TASK-009** — Build ui primitives: Button, Modal (focus-trapped), Toast, and the base app layout chrome.
  Files: `src/components/ui/Button.tsx`, `src/components/ui/Modal.tsx`, `src/components/ui/Toast.tsx`, `src/components/ui/index.ts`
  Notes: Minimal, token-driven (TASK-002 placeholders), keyboard accessible: Modal traps focus and closes on Esc; Toast auto-dismisses at 4 s. No animation libraries. Verify: Storybook not required — a scratch view exercising all three, keyboard-only.

- [x] **TASK-010** — CI workflow: typecheck, lint, unit tests, build, zero-network e2e.
  Files: `.github/workflows/ci.yml`
  Notes: Single job, Node LTS, Playwright with chromium only. Runs on push. Skip this task if the repo never goes to GitHub — but then run the same commands manually at each phase end. Verify: workflow green on push (or documented manual equivalent).

## Phase 1: Single-Document Signing & the Library

> **Goal:** The daily case works end-to-end — drop a PDF, draw/type/upload a signature that persists forever, place and resize elements, download a correctly flattened `-signed.pdf` — in under 60 seconds with a warm library.

**Reference sections — read these before starting this phase:**
- PRD: § 3 Data Model, § 4 API Specification, § 5 User Stories (US-001..US-005, US-007), § 6 Functional Requirements FR-001..FR-009, FR-013, § 8 UI/UX Requirements (Drop Zone, Editor, Modals), § 11 Edge Cases (File intake, Library, Editor & flatten, Session restore)
- Vision: § 3 Product Strategy > Core User Flows (Flows 1 & 2)

**Phase prompt — give this to your coding agent:**
> "Read docs/product-roadmap.md and find Phase 1. Then read only the Reference sections listed above from docs/prd.md and docs/product-vision.md. Continue from the first unchecked task. After each task, mark it complete in the roadmap and update the Status line. When all tasks are done, create a branch `phase-1/single-document-signing-and-library`, commit, push, and open a PR for review."

- [x] **TASK-011** — Build the DropZone view: full-window drag-and-drop + file picker with per-file validation.
  Files: `src/components/DropZone.tsx`
  Notes: FR-001 — accept `application/pdf` only, ≤ 100 MB, ≤ 50 files; per-file rejection toasts with copy from `strings.ts`; valid files dispatch `addDocuments` and transition to Editor. Whole window is the target (drag-enter overlay). Verify: drop a PDF + a .docx together — PDF loads, docx named in a toast.

- [x] **TASK-012** — Wire document loading: bytes → pdf.js document → page sizes into the store.
  Files: `src/stores/session.ts`, `src/pdf/render.ts`
  Notes: On add: read `ArrayBuffer`, `loadDocument`, capture `pageCount` and `pageSizes` (PDF points) per PRD § 3. Encrypted/corrupt files surface their typed error via toast and are not added (Edge Cases § File intake). Verify: password-protected fixture shows the exact copy "This PDF is password-protected. Unlock it and drop it again."

- [x] **TASK-013** — Build the Editor page canvas with lazy rendering and zoom.
  Files: `src/components/editor/EditorView.tsx`, `src/components/editor/PageCanvas.tsx`
  Notes: FR-002 — render visible pages ±1 via IntersectionObserver; fit-width default scale; zoom control (fit / 100% / 150%); release offscreen canvases. Verify: 50-page PDF scrolls smoothly; heap doesn't grow unbounded in DevTools memory panel.

- [x] **TASK-014** — Build page thumbnails sidebar.
  Files: `src/components/editor/PageThumbnails.tsx`, `src/pdf/render.ts`
  Notes: `renderThumbnail` at ~120 px width, cached as ImageBitmap; click scrolls the canvas to that page; current page highlighted. Verify: navigation works on a 20-page doc.

- [x] **TASK-015** — Build the DrawPad modal with signature_pad.
  Files: `src/components/library/DrawPad.tsx`
  Notes: FR-003 / US-001 — 2× resolution canvas, Undo (stroke-wise via `.toData()` manipulation), Clear, signature⇄initials toggle, Save disabled when empty. On save: trim transparent margins via canvas bounding-box scan, export PNG + strokeData, persist via `saveAsset`. Verify: draw → save → asset in DB with correct natural dimensions; browser restart keeps it.

- [x] **TASK-016** — Build the TypePad modal and image upload path.
  Files: `src/components/library/TypePad.tsx`, `public/fonts/`, `src/index.css` (@font-face)
  Notes: FR-004 / US-002 — bundle Caveat + Homemade Apple woff2 (OFL) locally per PRD Open Question 1; live preview; render to canvas → PNG at 2×. Upload: PNG/JPEG ≤ 10 MB, canvas re-encode (strips metadata), reject others with copy. Verify: typed and uploaded assets round-trip to the tray; zero-network test still passes (fonts local).

- [x] **TASK-017** — Build the LibraryTray: grouped assets, MRU order, rename, delete-with-confirm.
  Files: `src/components/library/LibraryTray.tsx`
  Notes: FR-005 — signatures group, initials group, "+" menu (Draw / Type / Upload), date & text buttons (wired in TASK-020), empty state "No saved signatures. Draw one to get started." Delete confirm mentions export ("Export a backup first if you're not sure."). Verify: full CRUD from the tray; MRU order updates after placement.

- [x] **TASK-018** — Implement library export/import.
  Files: `src/components/library/ImportExport.tsx`, `src/db/signatures.ts`
  Notes: FR-006 / US-003 — versioned JSON envelope, base64 PNGs; merge-import skipping duplicate ids with summary toast ("Added 4. Skipped 2 duplicates."); malformed file → atomic reject with copy; "last backed up" indicator fed by `prefs.lastExportAt`. Verify: Vitest round-trip — export → wipe fake DB → import → pixel-identical bytes.

- [x] **TASK-019** — Build the placement layer: drag from tray, move/resize/nudge/delete on canvas.
  Files: `src/components/editor/PlacementLayer.tsx`, `src/components/editor/PlacedElement.tsx`
  Notes: FR-007 — HTML5 drag from tray creates a placement at the drop point (~20% page width, aspect from asset); react-moveable for move + corner resize (aspect-locked for images); arrow nudge 1px/shift-10px; Delete removes; Esc deselects; positions stored normalized via `coords.ts`; clamp to page bounds. Verify: place, zoom to 150%, confirm the element tracks the page exactly.

- [x] **TASK-020** — Add date stamp and text box elements with inline editing.
  Files: `src/components/editor/PlacedElement.tsx`, `src/stores/session.ts`
  Notes: FR-008 / US-005 — date defaults to today via `prefs.dateFormat` (date-fns), click-to-edit cycles format and persists pref; text box inline-editable with font-size control (default 12 pt); empty text excluded at flatten. Verify: both render on canvas and survive selection/deselection.

- [x] **TASK-021** — Implement single-document flatten and download.
  Files: `src/pdf/flatten.ts`, `src/lib/files.ts`
  Notes: FR-009 — pdf-lib on the main thread for one doc: `embedPng` for image assets, Helvetica real text for date/text, coordinates converted via `coords.ts` (mind the y-flip). Download `{stem}-signed.pdf`; toast "Done. Downloaded {name}." Original bytes never mutated. Verify: **the correctness test** — place elements at page corners and center, download, open in an external viewer, confirm positions within 1 pt. Test with 3 of the founder's real PDFs.

- [x] **TASK-022** — Implement reload-safe work history (autosave + restore).
  Files: `src/db/history.ts`, `src/stores/session.ts`, `src/components/DropZone.tsx`
  Notes: FR-013 / US-007 — debounced 500 ms autosave of the full session; on load with a saved session, restore bar "Resume last session? — Resume / Start fresh" (fresh clears only after the new session's first save); prune > 7 days at startup; quota failure → one-time warning banner. Verify: place elements, hard-reload, Resume → identical state.

- [x] **TASK-023** — Extend the zero-network e2e into a full single-doc sign flow and add keyboard shortcuts.
  Files: `tests/e2e/sign-flow.spec.ts`, `src/components/editor/EditorView.tsx`, `src/components/editor/PlacementLayer.tsx`
  Notes: FR-016 partial (Cmd/Ctrl+S download, Delete, arrows, Esc) verified by Playwright: load app → drop fixture PDF → create type/upload/draw library items → place signature → arrow nudge → Esc deselect → Cmd/Ctrl+S download → Delete removal; zero-network assertion still holds with same-origin bundled worker asset exclusions. Verify: `npm run test:e2e`; full suite green.

## Phase 2: Batch Mode — the Magic Moment

> **Goal:** Drop a stack, place a saved signature once, apply to all, download a zip of signed PDFs — 10+ documents in under two minutes, with per-document progress, overrides, and graceful partial failure.

**Reference sections — read these before starting this phase:**
- PRD: § 5 User Stories US-006, § 6 FR-010..FR-012, § 4 API Specification (flatten.worker protocol), § 8 UI/UX (Documents queue), § 11 Edge Cases (Batch), § 7 Non-Functional > Performance
- Vision: § 3 Product Strategy > Magic Moment Design, > Core User Flows (Flow 3)

**Phase prompt — give this to your coding agent:**
> "Read docs/product-roadmap.md and find Phase 2. Then read only the Reference sections listed above from docs/prd.md and docs/product-vision.md. Continue from the first unchecked task. After each task, mark it complete in the roadmap and update the Status line. When all tasks are done, create a branch `phase-2/batch-mode-the-magic-moment`, commit, push, and open a PR for review."

- [x] **TASK-024** — Build the document queue: ordered document list with status, reorder, remove, and document opening.
  Files: `src/components/queue/DocumentQueue.tsx`, `src/stores/session.ts`
  Notes: FR-010 — the queue is the post-intake home; drag or keyboard reorder updates batch order; status follows `SessionDocument.status` plus "needs review"; clicking a doc opens the editor. Later consolidation moved remove and move actions into the row menu.

- [x] **TASK-025** — Implement template placement and apply-to-all.
  Files: `src/components/queue/TemplateApplyDialog.tsx`, `src/stores/session.ts`
  Notes: FR-011 / US-006 — placements on the source doc copy to every other doc at the same normalized coords and page index; docs lacking that page index are flagged "needs review" and skipped; after apply, per-doc placements diverge freely. Page-size aspect deviation > 10% flags "differs from template — review". Template copy is now a queue row action.

- [x] **TASK-026** — Build the flatten web worker with the message protocol.
  Files: `src/workers/flatten.worker.ts`, `src/pdf/flatten.ts`
  Notes: PRD § 4 worker protocol — refactor `flatten.ts` to be environment-agnostic (no DOM) and shared; worker receives transferable ArrayBuffers, flattens sequentially, posts per-doc progress; per-doc failure posts `error` for that doc and continues (Edge Cases § Batch). Single-doc download may keep the main-thread path. Verify: Vitest for shared flatten logic; manual 10-doc run keeps the UI responsive (drag a placement during flatten).

- [x] **TASK-027** — Add fflate zip assembly and the batch download flow.
  Files: `src/workers/flatten.worker.ts`, `src/components/batch/useBatchDownload.ts`, `src/components/queue/DocumentQueue.tsx`, `src/lib/files.ts`
  Notes: FR-012 — zip built in the worker (`signlite-batch-{yyyy-MM-dd}.zip`), signed docs named `{stem}-signed.pdf` with collision suffixes; "Download all" in the queue drives per-doc progress ("Signing 4 of 12…") and Cmd/Ctrl+Shift+S triggers the same attempt; partial failure → zip of successes + per-doc errors; success toast "Done. {n} documents signed."

- [x] **TASK-028** — Extend autosave and restore to full batch state.
  Files: `src/db/history.ts`, `src/stores/session.ts`
  Notes: Template placements, batch order, and per-doc statuses all persist and restore (US-007 applies to batches; Edge Cases § Batch reload-mid-flatten: session restores, user re-triggers download). Verify: mid-batch reload → Resume → order, statuses, placements identical.

- [x] **TASK-029** — Batch e2e test + the magic-moment timing run.
  Files: `tests/e2e/batch-flow.spec.ts`
  Notes: Playwright: drop 10 fixture PDFs → place on template → apply to all → download zip → unzip in the test and assert 10 valid PDFs with placements present (parse with pdf-lib in-test) → assert zero network requests throughout. Then the human check: the founder runs a **real batch** and times it against the old method. Verify: suite green; real batch < 2 minutes; log the before/after times in the PR description.

- [x] **TASK-030** — Profile and harden batch performance.
  Files: `src/workers/flatten.worker.ts`, `src/components/editor/PageCanvas.tsx`
  Notes: Profile a 20-doc × 10-page stack: no main-thread task > 50 ms during editing, flatten memory bounded (process documents sequentially, release buffers). Enforce session ceilings (50 docs / 500 pages) with clear per-file rejection copy. Verify: DevTools performance recording attached to the PR; ceilings tested.

## Phase 3: Polish, Hardening & Daily-Driver Readiness

> **Goal:** Every edge case from the PRD handled with quiet-utility copy, real design tokens applied, keyboard/accessibility complete, deployed to free static hosting — ready for the 30-day exclusive-use test.

**Reference sections — read these before starting this phase:**
- PRD: § 7 Non-Functional Requirements (all), § 11 Edge Cases & Error Handling (all tables), § 6 FR-014..FR-016, § 2 Infrastructure & Deployment
- Vision: § 4 Brand Strategy > Voice & Tone Guide, § 3 > Success Metrics
- Design: `docs/design.md` (§ token YAML + § Components) — generate via the Design System skill before TASK-032 if it still doesn't exist

**Phase prompt — give this to your coding agent:**
> "Read docs/product-roadmap.md and find Phase 3. Then read only the Reference sections listed above from docs/prd.md, docs/product-vision.md, and docs/design.md (if present). Continue from the first unchecked task. After each task, mark it complete in the roadmap and update the Status line. When all tasks are done, create a branch `phase-3/polish-hardening-daily-driver`, commit, push, and open a PR for review."

- [x] **TASK-031** — Sweep every edge case in PRD § 11 and close the gaps.
  Files: `src/lib/strings.ts`, various components
  Notes: Walk all five edge-case tables; implement any P0/P1 scenario not yet handled (IndexedDB-unavailable banner, quota warnings, oversized files, 51st file, zero-placement download tooltip, minimum placement size). Every message comes from `strings.ts` and matches the DO column of the voice table. Verify: a checklist run through each table row, checked off in the PR description.

- [x] **TASK-032** — Apply real design tokens from docs/design.md.
  Files: `tailwind.config.ts`, `src/index.css`, `src/components/ui/*`
  Notes: Replace TASK-002 placeholders with the generated token set (run the Design System skill first if `docs/design.md` is still missing — brand direction: quiet utility). Reconcile component names used in PRD § 8 with the design doc. Verify: visual pass of all three screens + modals against the design doc; WCAG AA contrast spot-checks.

- [x] **TASK-033** — Complete keyboard support and the accessibility pass.
  Files: `src/components/editor/EditorView.tsx`, `src/components/ui/*`
  Notes: FR-016 complete (incl. Cmd/Ctrl+Shift+S batch download, `?` shortcut overlay); tray and batch list keyboard-navigable; aria-live region announcing placements ("Signature placed on page 2"); focus states visible everywhere. Verify: full sign flow performed keyboard-only; screen-reader smoke test of the announcements.

- [x] **TASK-034** — Loading and empty states everywhere; final copy review.
  Files: various components, `src/lib/strings.ts`
  Notes: Page-sized render skeletons, progressive thumbnails, batch progress states per PRD § 8; every empty state matches spec ("Drop a PDF anywhere.", empty tray prompt). Read every string aloud against the voice guide's DON'T column. Verify: throttled-CPU walkthrough shows no blank flashes or layout jumps.

- [ ] **TASK-035** — Run the founder's real-document gauntlet.
  Files: (test fixtures noted in `tests/README.md`, not committed if confidential)
  Notes: The founder's ten most recent real PDFs through single-doc flow; one real batch through bulk mode. Any rendering or flatten failure becomes a fix-task before this task closes (vision § Key Assumptions 4). Verify: 10/10 render and flatten correctly; results table in the PR.

- [ ] **TASK-036** — Durability drill: wipe-and-restore + storage persistence.
  Files: `src/db/signatures.ts` (fixes if the drill finds gaps)
  Notes: Vision § Success Metrics durability check — export library, clear site data, import, confirm pixel-identical assets; confirm `navigator.storage.persist()` was requested and the backed-up nudge fires per FR-006 rules. Verify: drill documented in the PR; no data loss.

- [ ] **TASK-037** — Performance verification against PRD § 7 budgets.
  Files: `vite.config.ts` (chunking), various
  Notes: Initial bundle < 300 KB gz (pdf.js/pdf-lib lazy-loaded on first drop — add manualChunks/dynamic imports as needed); cold load < 2.5 s; first render < 2 s; placement drag 60 fps. Verify: Lighthouse + bundle analyzer output attached to PR.

- [x] **TASK-038** — Harden the zero-network guarantee for production.
  Files: `index.html`, `tests/e2e/zero-network.spec.ts`
  Notes: Re-verify CSP against the built output (not just dev); extend the network assertion across all three e2e flows; grep the bundle for `fetch(`/`XMLHttpRequest` occurrences and justify each hit (pdf.js internals that never fire are acceptable; document them). Verify: `connect-src 'none'` intact in `dist/`; all e2e network assertions green.

- [ ] **TASK-039** — Deploy to free static hosting.
  Files: `.github/workflows/deploy.yml` (or Pages config), `docs/launch-notes.md`
  Notes: Cloudflare Pages publishes the exact verified CI `dist` artifact, without rebuilding in the publish job. The owner configures credentials and required production approval as described in `docs/launch-notes.md`. Record the URL and live-header/artifact checks there. Verify: the production URL signs a real document with the Network tab open and silent. No local implementation test authorizes deployment.

- [ ] **TASK-040** — Set up the 30-day exclusive-use test log.
  Files: `docs/daily-driver-log.md`
  Notes: The product's primary success metric (vision § Success Metrics): a simple dated log — every document signed, every fallback to an old tool with its reason. Include the batch timing results from TASK-029. Verify: file exists with the format and the first entry.

- [x] **TASK-041** — Pin-the-tab finish: favicon, title, and PWA-free installability notes.
  Files: `index.html`, `public/favicon.svg`
  Notes: Terse title ("SignLite"), a minimal favicon (no design-by-committee — one glyph in the accent color), correct meta description. No PWA manifest (out of scope) — but the pinned-tab experience should be clean. Verify: pinned tab looks intentional; page title correct.

## Agent Session Guide

### How to Use This Roadmap with Your Coding Agent

Works with any coding agent (Claude Code, Codex, Pi, Opencode — the founder uses several; prompts below are agent-agnostic).

1. **Start a session:** Give your coding agent the phase prompt at the beginning of each phase.
2. **Read selectively:** Each phase lists its Reference sections — the specific parts of the PRD and vision doc needed for that phase. The agent should read only those sections, not the entire documents.
3. **Let it work:** The agent reads the roadmap, finds the first unchecked task, implements it, and marks it complete.
4. **One session = one phase (ideally):** Try to complete a full phase in one session for best continuity. If you need to stop, the agent can resume from the last unchecked task.
5. **Push a PR for review:** When a phase is complete, push the work as a PR and let a review agent (e.g. [CodeRabbit](https://coderabbit.ai)) review it before starting the next phase. If you skip GitHub/PRs, you give up automated review that catches bugs the coding agent won't flag — at minimum run the full test suite and manually verify the phase goal.
6. **Need more context?** If a task references a section not in the phase's Reference sections, the agent should read just that section on demand.

### Session Tips

- **Don't read everything:** The PRD and vision doc are large. Each phase's Reference sections tell the agent exactly what to read. Loading the full documents wastes context.
- **Don't skip tasks:** Tasks are ordered intentionally. Skipping creates dependency issues.
- **Verify after each phase:** Run the app after completing a phase to confirm everything works before moving on. The zero-network e2e is the canary — it must be green at every phase boundary.
- **Review before moving on:** Don't start the next phase until the phase PR is reviewed and merged (or the manual equivalent is done).
- **Update the status line:** After completing tasks, update the header: `**Status:** X/41 tasks complete` and `**Current Phase:** Phase N — {Title}`.

### Prompt Templates

**Starting a new phase:**
> "Read docs/product-roadmap.md and find the current phase. Read only the Reference sections listed for that phase from docs/prd.md, docs/product-vision.md, and docs/design.md (if present). Start working on the first unchecked task. After completing each task, update the checkbox to [x] in the roadmap file and update the Status line. Continue through the phase."

**Resuming after a break:**
> "Read docs/product-roadmap.md. Find where we left off (first unchecked task). Read only the Reference sections listed for the current phase. Continue from the first unchecked task."

**After completing a phase:**
> "Phase [N] is complete. Create a branch called phase-{N}/{slug}, commit all work, push, and open a PR targeting main. Title it 'Phase {N}: {Title}' and include the phase goal, completed task count (TASK-{first} through TASK-{last}), and what to verify manually in the body."

**Fixing an issue:**
> "There's a problem with [description]. Read the relevant section of docs/prd.md for the expected behavior and fix it. Don't mark any new tasks complete until the fix is verified. If the fix touches signing or file handling, re-run the zero-network e2e."

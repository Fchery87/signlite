# Spec: SignLite v2 — Atelier Paper Redesign, Batch UX & Asset Hardening

Status: agreed
Related: [ADR 0004](../adr/0004-atelier-paper-redesign-and-batch-ux.md), [Design System](../design.md), [Glossary](../GLOSSARY.md), [Atelier Paper Prototype](../../prototypes/atelier-paper.html), [Tickets](../tickets/v2-atelier-redesign/)

## Problem

SignLite's privacy and PDF-geometry engineering are strong, but its current UI/UX and build pipeline undermine real-world signing speed:
1. **Build & storage bloat:** `dist/` ships ~190 unused `cmaps/` and `standard_fonts/` files alongside `src/pdf/generated/pdfAssets.ts`, ships `pdf.worker.min.mjs` twice (`?url` preload + `?raw` Blob), ships uncompressed `.ttf` script fonts, retains dead Phase 0 scratch files (`PdfScratch.tsx`, `samplePdf.ts`) and pre-v1 legacy fallbacks, and scans the entire `sessions` store (deserializing all PDFs) during retention checks.
2. **WYSIWYG editor gaps:** Text previews (`PlacedTextBody` and inline input) ignore viewport `scale`, text editing uses a single-line `<input>` despite multiline flattening support, date stamps are locked to `Date.now()`, and common form stamps (`✓`, `✕`) are absent.
3. **Signature capture friction:** Drawn strokes connect via straight polyline segments instead of smooth Bézier curves, ink is hardcoded to `#111827` (no fountain blue), and uploaded JPEG/photo signatures retain opaque white rectangles.
4. **Inverted single-doc & batch flows:** Dropping 1 PDF forces users through the Queue table; DropZone blocks intake while 3.5 MB+ assets warm up; existing cryptographic `/Sig` fields produce no intake warning; the Queue promotes a hardcoded page-1 bottom-left signature stamp while burying "Copy placements to all" in a row overflow menu; variable-length batches have no **Last Page** anchor; and recurring layouts cannot be saved as **Placement Presets**.

## Goal

Deliver the **Atelier Paper** visual redesign, eliminate duplicated assets and WYSIWYG bugs, and upgrade SignLite's single-document and variable-length batch signing flows—while preserving 100% of the zero-network CSP, offline PWA, PDF geometry, and multi-tab durability guarantees.

## User stories and acceptance criteria

### 1. Clean, deduplicated zero-network bundle & indexed retention
As a maintainer and user, I want SignLite to ship zero duplicate PDF assets or dead code and prune expired sessions via index keys, so cold loads and offline caches stay fast and bounded.

- **AC-1.1:** Given a production build (`npm run build && npm run verify:production`), when inspecting `dist/` and `sw.js`, then `dist/cmaps/`, `dist/standard_fonts/`, and duplicate `?url` `pdf.worker.min.mjs` assets do not exist, and `pdf.js` renders CJK/standard-font PDFs purely from resident bundled assets with zero network requests.
- **AC-1.2:** Given bundled signature fonts in `public/fonts/`, when inspected and loaded in `TypePad`, then they ship as `.woff2` files and rasterize typed signatures identically after offline reload.
- **AC-1.3:** Given expired and fresh Work Sessions in IndexedDB, when `listSessionCandidates` runs, then it queries the `by-updated-at` index with `IDBKeyRange.upperBound(cutoff, true)` instead of scanning the full `sessions` store.
- **AC-1.4:** Given the repository tree, when searching for `PdfScratch`, `samplePdf`, `docs/design.html`, legacy `Placement.assetId`/`assetPngBytes` export fallbacks, or production `saveSession`/`clearSession` exports, then none exist in `src/` and all unit/E2E checks pass.

### 2. Atelier Paper visual system & clickable zero-network proof
As a user, I want a calm, archival stationery interface with unified copy and an inspectable zero-network status badge, so the app feels trustworthy and distraction-free on desktop and mobile.

- **AC-2.1:** Given any view (`dropzone`, `queue`, `editor`, and all modals), when rendered at `1440×900` and `390×844`, then all surfaces, borders, buttons, typography, and active selection states match the **Atelier Paper** tokens in `docs/design.md` (`#F6F4EF` mist, `#FFFFFF` surface, `#E9E5DB` well, `#171614` ink, `#1B438A` accent) with zero horizontal overflow.
- **AC-2.2:** Given the global header on Drop Zone and Queue, when clicking the `0 network requests` privacy pill, then a Zero-Network Verification modal opens displaying CSP (`connect-src 'none'`), PDF action sanitization, and offline cache scope.
- **AC-2.3:** Given `DrawPad`, `TypePad`, and all editor/queue components, when auditing UI strings and styling, then zero hardcoded copy or off-palette Tailwind classes (e.g. `text-slate-600`, `.slice(0, -1)`) remain outside `src/lib/strings.ts`.

### 3. True WYSIWYG Editor (zoom-scaled text, multiline, custom dates, form stamps)
As a signer filling and signing PDFs, I want text previews to match export at every zoom level, multiline text editing, custom dates, and checkmark/cross stamps, so I never need a second PDF tool.

- **AC-3.1:** Given a Text or Date Placement in the Editor, when switching zoom across `Fit`, `Width`, `100%`, and `150%`, then the rendered font size, line height, and padding scale proportionally with `scale` and match the flattened PDF within 1 PDF point.
- **AC-3.2:** Given a Text Placement, when double-clicking or clicking `Edit`, then a multiline `<textarea>` opens where `Enter` inserts a newline, `Escape` or blur commits, and exported PDF text preserves all lines inside box bounds.
- **AC-3.3:** Given a Date Placement, when selected, then the contextual toolbar provides both a native date input (allowing any custom effective date, not only `Date.now()`) and a format cycle control; both preview and flattened PDF export the chosen date.
- **AC-3.4:** Given the Editor tools panel, when selecting `Check (✓)` or `Cross (✕)` and clicking a page, then a crisp vector/PNG stamp is placed, movable/resizable, undoable, and flattened cleanly into the downloaded PDF.
- **AC-3.5:** Given empty text or unsupported Unicode glyphs at download time, when clicking Download, then empty text boxes are omitted and unsupported glyphs fail cleanly before writing with the exact offending characters named.

### 4. Upgraded Signature Capture (Bézier ink, ink colors, background removal)
As a user creating reusable signatures, I want smooth drawn strokes, ink color choices, and clean transparent uploads from white-paper photos, so my signatures look crisp on every document.

- **AC-4.1:** Given the Draw modal, when drawing with mouse, touch, or pen, then strokes render via smooth quadratic Bézier interpolation with selectable ink color (`Charcoal #141413`, `Fountain Blue #1B438A`, `Archival Navy #0F2544`) and stroke weight (`Fine`, `Medium`, `Bold`), and persist faithfully as transparent PNGs.
- **AC-4.2:** Given the Type modal, when entering a name and selecting an ink color and bundled font, then the live preview and saved PNG match the selected ink and font with zero network requests.
- **AC-4.3:** Given the Upload modal with a PNG/JPEG signature on a light/white background, when toggling `Remove white paper background` and adjusting the cutoff slider, then light background pixels convert to transparency in the preview and saved PNG while stripping EXIF metadata via canvas re-encode.
- **AC-4.4:** Given an invalid or oversized (>10 MB) upload file, when dropped/selected, then the app rejects it with `STRINGS.errors['upload-invalid']` without mutating the Signature Library.

### 5. Fast Single-PDF Intake, Non-Blocking Warmup & Existing Digital Signature Warning
As a signer dropping one document or a previously signed contract, I want single-PDF drops to open immediately in the editor and existing cryptographic signatures to be flagged before I invalidate them.

- **AC-5.1:** Given an empty Work Session on Drop Zone, when dropping or picking exactly 1 valid PDF, then SignLite opens the `editor` view directly (with `← Documents` available); when dropping 2+ PDFs, it opens the `queue` view.
- **AC-5.2:** Given a cold page load where `ensureRuntimeReady()` is still warming PDF workers, when a user drops PDFs immediately, then the files are accepted into a visible pending queue and automatically parsed once ready—never rejected with a dead lockout.
- **AC-5.3:** Given a PDF containing an existing AcroForm `/Sig` digital signature dictionary, when loaded at intake, then SignLite sets a non-blocking warning indicator (`Existing digital signature`) visible in the Queue row and an Editor review notice explaining that exporting will invalidate existing digital signatures.

### 6. Variable-Length Batch Signing (Workflow Strip, Last-Page Anchor & Placement Presets)
As a user batch-signing recurring stacks of variable-length PDFs (e.g., 3-, 4-, and 5-page leases), I want a clear 2-step batch bar, Last-Page anchoring, and reusable Placement Presets so I finish stacks in under 90 seconds.

- **AC-6.1:** Given ≥2 documents in the Queue, when viewing the Queue, then a 2-step Batch Workflow Strip displays at the top promoting `Place on one doc → Copy placements to stack → Download ZIP` with a direct CTA once any document has placements (no longer hidden solely in a `...` menu).
- **AC-6.2:** Given any Placement in the Editor, when toggling its Page Anchor between `Page N` (`fixed`) and `Last page` (`last`), then copying placements to a batch with `Anchor to Last Page` enabled maps `last`-anchored (or source final-page) placements to `target.pageCount - 1` across 3-, 4-, and 5-page documents without false `Needs review` flags.
- **AC-6.3:** Given `Exact Page #` mode in the Copy Placements modal when a target document has fewer pages than a fixed placement's `pageIndex`, then that target is clearly flagged `Needs review` in the preview and skipped safely while compatible documents proceed.
- **AC-6.4:** Given placements on a document, when saving as a named **Placement Preset**, then it persists locally in IndexedDB, appears on both the Drop Zone Home Dock and Queue Right Rail, can be applied to selected/all documents in one click (respecting `last` anchors), and round-trips cleanly through Library JSON export/import.
- **AC-6.5:** Given the Queue floating selection bar, when applying a saved signature or preset, then no silent hardcoded page-1 bottom-left overwrite happens without explicit user-chosen preset/template confirmation.

## Test seams

1. **Pure domain & PDF seams (Vitest):** `src/lib/workSessionEditor.ts` (anchors, presets, single-doc routing), `src/pdf/flatten.ts` + `src/pdf/coords.ts` + `src/pdf/textLayout.ts` (zoom-invariant multiline text, custom dates, check/cross stamps, `/Sig` detection), `src/db/signatures.ts` + `src/db/history.ts` (index-range retention, preset persistence & backup round-trip), `src/components/library/canvas.ts` (Bézier strokes, ink color, background removal).
2. **Build & artifact seam (Node scripts + Vitest):** `npm run build && npm run verify:production` + `tests/unit/production-artifact.test.ts` + `tests/unit/pwa-build.test.ts` (verifying zero duplicate cmaps/fonts/worker files and strict `< 300 KiB` initial JS gzip budget).
3. **Live browser E2E seam (Playwright Chromium + WebKit mobile):** `tests/e2e/zero-network.spec.ts`, `sign-flow.spec.ts`, `batch-flow.spec.ts` (variable-length 3p/4p/5p last-page batch + ZIP inspection), `text-output.spec.ts` (multiline + custom date + zoom screenshot/rect parity), `mobile-flow.spec.ts` (390px Atelier Paper overflow check).

## Decisions that constrain the build

- **Zero-network & CSP:** `connect-src 'none'` on documents and worker-only fetch scope on `/sw.js` (`public/_headers`) are immutable.
- **Mutation boundary:** All Work Session edits—including Page Anchors, Check/Cross stamps, and Preset application—must flow exclusively through `WorkSessionEditor` via `src/stores/session.ts` (ADR 0001).
- **Storage & compatibility:** Keep full-record revision-checked session commits (`commitSession`, ADR 0002). Store Placement Presets safely without breaking existing `signlite` IndexedDB v1 readers/rollback safety (store in `prefs` or versioned DB upgrade with explicit migration + library backup envelope bump supporting v1 & v2 import).
- **Export policy:** Preserve fail-closed `/JavaScript` and `/Launch` action stripping in `src/pdf/exportPolicy.ts` (ADR 0003).

## Out of scope

- Backend services, cloud sync, user accounts, telemetry, or payments.
- Certificate-backed PKI/X.509 digital signing or server-side audit trails.
- DOC/DOCX client-side conversion.
- Dark mode toggle (`Drafting Desk` prototype is preserved in `prototypes/drafting-desk.html` as a future candidate, not part of this v2 build).
- Physical hardware/stylus acceptance (remains an owner-only gate in `docs/release-acceptance.md`).

## Open questions

1. **Preset storage location:** Should `PlacementPreset[]` live inside the existing `prefs` store (zero IndexedDB version bump, preserves instant static rollback to v1) or in a new `presets` object store (IndexedDB v2)? *Owner decides before Ticket 06 starts (recommended: `prefs` store for zero-migration rollback safety, or v2 only if preset count grows large).*
2. **Library backup envelope version:** When adding presets to `exportLibrary()`, emit `{ version: 2, signatures, presets }` while continuing to accept `version: 1` imports cleanly? *Owner confirms in Ticket 06.*

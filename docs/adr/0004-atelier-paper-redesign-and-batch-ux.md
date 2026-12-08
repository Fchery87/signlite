# 0004: Adopt Atelier Paper design system, v2 batch UX, and Shipwright workflow

Status: accepted
Date: 2026-12-07

## Context

A codebase and market audit on 2026-12-07 established three facts:
1. Basic client-side PDF signing is now crowded (BentoPDF, SimplePDF, DocSigner), so SignLite's defensible differentiation rests on **verifiable `connect-src 'none'` privacy + persistent library + high-speed local batch signing**.
2. Several UX and build defects undermine that wedge: duplicate PDF worker/CMap/standard-font assets ship in `dist/`, `PlacedTextBody` does not scale with editor zoom, text editing uses a single-line `<input>` despite multiline flattening support, date stamps are locked to `Date.now()`, single-PDF drops route through the Queue instead of opening the Editor, and the Queue's primary selection action blindly places a signature at bottom-left of page 1 while burying "Copy placements to all" inside an overflow menu without last-page anchoring or saved presets.
3. Three interactive redesign prototypes were evaluated (`prototypes/index.html`): **01 Atelier Paper**, **02 Precision Studio**, and **03 Drafting Desk**. The project owner selected **Atelier Paper** and requested adopting the **Shipwright** workflow (`AGENTS.md`, `docs/specs/`, `docs/tickets/`, `docs/GLOSSARY.md`) to replace ad-hoc phase checklists.

## Decision

1. **Design system:** Adopt **Atelier Paper** (`docs/design.md`, reference `prototypes/atelier-paper.html`) as SignLite's canonical UI system: warm cotton paper (`#F6F4EF`), linen canvas well (`#E9E5DB`), charcoal-iron primary controls (`#171614`), editorial system-serif headings, and archival fountain-pen cobalt (`#1B438A`) strictly for active selection, armed state, and optional signature ink. Remove the obsolete `docs/design.html`.
2. **Batch & Editor UX upgrades:**
   - Route 1-PDF initial drops directly to the Editor; keep 2+ PDFs on the Queue.
   - Replace hardcoded page-1 batch placement with a promoted 2-step batch workflow strip, **`Page Anchor` (`fixed` | `last`)** support for variable-length stacks, and persistent **Placement Presets** in IndexedDB (included in library backup JSON).
   - Fix WYSIWYG zoom-scaled text preview, multiline `<textarea>` editing, custom date picking, Checkmark (`✓`) / Cross (`✕`) stamps, quadratic Bézier drawing with ink-color swatches, white-background removal on uploaded signature images, and intake detection of existing `/Sig` digital signatures.
3. **Asset & storage hygiene:** Remove duplicate `vite-plugin-static-copy` CMap/font files, duplicate `?url` worker preload in `src/pdf/runtime.ts`, dead Phase 0 scratch files (`PdfScratch.tsx`, `samplePdf.ts`), pre-v1 legacy compatibility fallbacks, and full-store retention scans in `src/db/history.ts`. Convert bundled script fonts from `.ttf` to `.woff2`.
4. **Delivery process:** Standardize on the Shipwright loop (`AGENTS.md` → `docs/specs/` → `docs/tickets/` → `build-ticket` / `run-lanes` → `verify-live` → `review-change` → `ship-it`).

## Options considered

1. **Keep the 2026-11-02 monochrome UI and patch bugs piecemeal:** Lowest short-term churn, but leaves the batch workflow inverted, omits presets/last-page anchoring, and preserves contradictory documentation.
2. **Adopt Precision Studio (high-density technical instrument):** Strong for power users with live coordinate readouts, but visually busier than SignLite's quiet-utility identity.
3. **Adopt Drafting Desk (matte dark studio):** Great for glare reduction, deferred as a potential future theme toggle rather than the default light stationery aesthetic.
4. **Adopt Atelier Paper + Shipwright workflow (chosen):** Strongest brand coherence, fixes every confirmed UX/code defect through small vertically-sliced tickets, and preserves every existing privacy, CSP, and multi-tab durability invariant.

## Consequences

- **Easier:** New agents and contributors onboard from one root `AGENTS.md`; work breaks into parallelizable vertical tickets with explicit acceptance tests; batch signing handles variable-length document stacks cleanly; `dist/` shrinks dramatically by eliminating duplicate assets.
- **Harder / watch for:** Adding `PlacementPreset` persistence to IndexedDB requires either a new object store (careful IndexedDB schema version bump per `MIN_COMPATIBLE_DB_VERSION` and ADR 0003 rollback rules) or storing presets inside the existing `prefs` store with strict validation—tickets must honor backward-safe schema rules. Also ensure `prototypes/` remains ignored by ESLint and excluded from `dist/`.

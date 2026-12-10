# 01: Clean up dead code, deduplicate PDF assets, and index retention scans

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#1-clean-deduplicated-zero-network-bundle--indexed-retention) (AC-1.1 through AC-1.4)
Blocked by: none
Size: medium

## Goal

Eliminate duplicated static PDF assets and worker copies from `dist/`, convert bundled script fonts to `.woff2`, remove Phase 0 dead code and pre-v1 legacy fallbacks, and switch retention scanning to the IndexedDB `by-updated-at` index.

## Done when

- [ ] `vite-plugin-static-copy` copying of `cmaps/*` and `standard_fonts/*` is removed from `vite.config.ts` (and unused devDependency removed from `package.json`); `dist/cmaps/` and `dist/standard_fonts/` no longer exist while `BundledCMapReaderFactory` and `BundledStandardFontDataFactory` continue rendering CJK/standard-font PDFs offline.
- [ ] The duplicate `pdfjs-dist/build/pdf.worker.min.mjs?url` import and `<link rel="modulepreload">` in `src/pdf/runtime.ts` are removed so only `src/pdf/workerSource.ts` (`?raw` Blob worker) ships.
- [ ] `public/fonts/Caveat-Regular.ttf` and `HomemadeApple-Regular.ttf` are converted to `.woff2` (updating `index.html`, `src/index.css`, `src/components/library/canvas.ts`, and `scripts/pwa-build.mjs`), preserving OFL notices and offline typed-signature rendering.
- [ ] Dead files `src/components/PdfScratch.tsx` and `src/lib/samplePdf.ts` are deleted.
- [ ] Pre-v1 legacy `Placement.assetId`/`assetPngBytes` export fallbacks and unused `saveSession`/`clearSession` exports in `src/db/history.ts` are cleaned up (moving any test-only fixtures into `tests/`).
- [ ] `listSessionCandidates` in `src/db/history.ts` queries `tx.store.index('by-updated-at').openCursor(IDBKeyRange.upperBound(cutoff, true))` instead of scanning the full `sessions` store.
- [ ] Unhappy path handled: missing/corrupt CMap diagnostic test (`pdf-assets.spec.ts`) and retention lock-refusal tests still pass.
- [x] `npm run typecheck`, `npm run lint`, `npm test -- --maxWorkers=2`, `npm run build`, `npm run verify:production`, and `npm run test:e2e` pass with zero duplicate asset files in `artifact-manifest.json`. (CI run 48466636601, 2026-12-10: 63/63 E2E incl. touch-webkit; locally verified 2026-12-09 on Node v24.22.3.)

## Notes

- Likely files: `vite.config.ts`, `package.json`, `src/pdf/runtime.ts`, `src/pdf/render.ts`, `src/db/history.ts`, `src/db/schema.ts`, `src/pdf/flatten.ts`, `src/workers/flatten.worker.ts`, `src/components/editor/PlacedElement.tsx`, `public/fonts/`, `index.html`, `src/index.css`.
- Check `tests/unit/production-artifact.test.ts` and `tests/unit/pwa-build.test.ts` for any hardcoded file-count or `.ttf` expectations and update them honestly.
- Run `vet-dependency` / `npm run audit:runtime` & `npm run audit:tooling` after updating `package.json`.

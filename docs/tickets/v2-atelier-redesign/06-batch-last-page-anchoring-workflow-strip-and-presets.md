# 06: Variable-length batch signing — workflow strip, Last-Page anchoring, and Placement Presets

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#6-variable-length-batch-signing-workflow-strip-last-page-anchor--placement-presets) (AC-6.1 through AC-6.5)
Blocked by: 02, 03
Size: medium

## Goal

Deliver SignLite's upgraded batch-signing magic moment: a visible 2-step Batch Workflow Strip, `Last Page` anchoring for variable-length PDF stacks, and reusable Placement Presets persisted locally and included in library backups.

## Done when

- [ ] `Placement` adds optional `anchor?: 'fixed' | 'last'` (default `'fixed'`; placements created on the final page of a document can be toggled to `'last'` in the Editor contextual toolbar and inspected in the Placed Elements rail).
- [ ] `DocumentQueue.tsx` displays the Atelier Paper **2-step Batch Workflow Strip** (`1. Place elements on one doc → 2. Copy placements to stack → 3. Download signed ZIP`) with a primary CTA button for copying placements from a placed document, plus direct row-level `Copy to all` actions (no longer buried exclusively in `...`).
- [ ] `TemplateApplyDialog.tsx` provides an `Anchor to Last Page` vs `Exact Page #` toggle with a live per-document preview table showing the exact target page for each document in variable-length stacks (e.g., 3p, 4p, 5p). In `last` mode, source final-page / `last`-anchored placements map to `target.pageCount - 1` cleanly; in `fixed` mode, shorter documents are flagged `Needs review` and skipped safely.
- [ ] Users can save the active document's placements as a named **Placement Preset** (`Save layout as reusable preset`), view saved presets in the Drop Zone Home Dock and Queue Right Rail, apply a preset to selected/all documents in one click (respecting `last` anchors and creating fresh Work Session signature snapshots), and delete/rename presets.
- [ ] Queue floating selection bar replaces hardcoded page-1 blind placement with explicit Preset / Template copy actions and `Download Selected ZIP`.
- [ ] Library backup JSON (`exportLibrary` / `importLibrary`) exports and validates presets alongside signatures while remaining backward-compatible with `version: 1` backup files.
- [ ] Unhappy paths handled: applying a preset whose signature image was deleted or is missing surfaces a clear error without partial state corruption; stale batch previews still reject cleanly; multi-tab read-only and active batch lease locks continue to refuse mutations.
- [ ] Unit tests (`work-session-editor.test.ts`, `batch-signing.test.ts`, `document-queue.test.tsx`, `signatures.test.ts`) and Playwright E2E tests (`batch-flow.spec.ts`, `library-backup.spec.ts`, `queue.spec.ts`) verify a variable-length (3p/4p/5p) batch ZIP output with placements on every document's final page.

## Notes

- Resolve Open Question 1 from the spec with the owner before modifying `src/db/schema.ts`: storing `presets` inside the existing `prefs` store keeps `MIN_COMPATIBLE_DB_VERSION = 1` and preserves instant static rollback (ADR 0003).
- Check `BatchSigning` and `flatten.worker.ts`: flattened outputs require concrete `pageIndex` values resolved when placements are copied/applied, so the worker protocol stays simple.

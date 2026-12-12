# 05: Single-PDF fast path, non-blocking runtime warmup, and existing digital-signature detection

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#5-fast-single-pdf-intake-non-blocking-warmup--existing-digital-signature-warning) (AC-5.1 through AC-5.3)
Blocked by: 02
Size: small

## Goal

Make single-document signing instantaneous by opening 1-PDF drops directly in the Editor, accepting drops immediately while the PDF runtime warms up, and detecting existing cryptographic `/Sig` signatures on intake.

## Done when

- [x] When `addDocuments` commits into an empty Work Session (`previousCount === 0`), dropping exactly **1** valid PDF switches `view` directly to `'editor'` (selecting that document); dropping **2+** PDFs switches `view` to `'queue'`. Dropping additional PDFs from inside the Queue or Editor preserves the current view.
  - `viewAfterIntake` in `src/stores/session.ts`; `store.test.ts` "opens a single document…", "sends two or more documents…", "preserves the queue view…", "preserves the editor view…"; E2E `sign-flow.spec.ts` "flags only the document that carries an existing digital signature in the queue" (2 docs → queue) and every single-PDF spec exercising the editor fast path via `openQueuedDocument`.
- [x] `DropZone.tsx` accepts file drops and file-picker selections even while `ensureRuntimeReady()` is still loading, displaying them in the intake status list (`Preparing runtime…`) and automatically processing them as soon as readiness resolves.
  - Held-intake queue + readiness drain effect in `src/components/DropZone.tsx`; `dropzone.test.tsx` "accepts drops while the runtime warms up…", "does not discard files that were held when the drop zone unmounts"; E2E `intake-limits.spec.ts` "accepts drops while the runtime is still preparing and processes them once ready".
- [x] During PDF intake (`src/lib/files.ts` / `src/pdf/`), SignLite inspects the PDF structure (bounded safely) for existing AcroForm `/Sig` signature fields (`hasExistingDigitalSignature: boolean` on `SessionDocument`).
  - `inspectPdfForSignature` (read-only byte scan bounded by `MAX_FILE_SIZE`, never throws) in `src/lib/files.ts`, set in `createSessionDocument`; field added to `SessionDocument` only (`src/db/schema.ts`); `files.test.ts` (raw markers, lookalikes, pdf-lib field fixture, truncated/random bytes) and `create-session-document.test.ts` "records whether the source pdf already contains digital signature fields".
- [x] Documents with `hasExistingDigitalSignature === true` show an inline `Existing digital signature` warning tag in the Queue row and a dismissible/acknowledgeable review notice banner in the Editor warning that exporting invalidates existing digital signatures.
  - Tag in `DocumentQueue.tsx` (`text-warning` on `bg-warning-subtle`), dismissible banner in `EditorView.tsx`; `document-queue.test.tsx` "flags documents that already contain a digital signature", `editor-view.test.tsx` "warns that export invalidates… dismissible"; E2E `sign-flow.spec.ts` "warns about an existing digital signature in the editor and the queue".
- [x] Unhappy paths handled: if runtime preparation fails while files are queued, the intake list reports the failure cleanly with the Retry action; corrupt/encrypted PDFs still reject per-file without crashing `/Sig` inspection; 50-doc / 500-page / 500 MB ceilings remain enforced.
  - `dropzone.test.tsx` "reports a runtime preparation failure for queued files…", "refuses new drops while runtime preparation has failed"; E2E `intake-limits.spec.ts` "reports runtime preparation failure for queued files with the retry action"; inspection never throws (`files.test.ts` truncated/random bytes) and corrupt/encrypted files reject before inspection in `createSessionDocument`; ceilings untouched — `intake-limits.spec.ts` 51st-doc/mixed-batch and `store.test.ts` ceiling refusals stay green.
- [x] Unit tests (`store.test.ts`, `dropzone.test.tsx`, `create-session-document.test.ts`, `files.test.ts`) and Playwright E2E tests (`intake-limits.spec.ts`, `sign-flow.spec.ts`, `queue.spec.ts`) cover every item above and pass.
  - Full unit suite 429/430 green (the 1 failure is a 5 s load-timeout in `placement-toolbar.test.tsx`, a file this ticket does not touch; it passes in isolation — three lanes share this box). Named E2E: `npx playwright test intake-limits sign-flow queue --project=desktop-chromium` → 10 passed.

## Notes

- Update any existing Playwright helper (e.g. `tests/e2e/helpers/fixtures.ts` `openQueuedDocument`) that previously assumed a single-PDF drop always stopped at the Queue view.
  - Done: `openQueuedDocument` now waits for queue-or-editor and returns early on the fast path; `mobile-flow`, `accessibility`, and `layout-height` specs that asserted the Queue after a single-PDF drop step back via `All documents`.
- Keep `/Sig` inspection read-only and non-blocking (never mutate `pdfBytes` at intake).
  - Done: the scan wraps the bytes in a `Uint8Array` view without copying or writing; `createSessionDocument` passes the original `pdfBytes`.
- Detection is a best-effort byte-level scan: PDFs that hide `/FT /Sig` inside compressed object streams read as unsigned (documented on the function; a warning indicator, not verification).
- DropZone drains held drops on unmount (resume / back-to-documents) so accepted files are never silently discarded; session identity captured at drop time still guards the commit.

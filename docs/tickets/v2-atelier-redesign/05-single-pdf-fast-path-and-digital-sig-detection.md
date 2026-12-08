# 05: Single-PDF fast path, non-blocking runtime warmup, and existing digital-signature detection

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#5-fast-single-pdf-intake-non-blocking-warmup--existing-digital-signature-warning) (AC-5.1 through AC-5.3)
Blocked by: 02
Size: small

## Goal

Make single-document signing instantaneous by opening 1-PDF drops directly in the Editor, accepting drops immediately while the PDF runtime warms up, and detecting existing cryptographic `/Sig` signatures on intake.

## Done when

- [ ] When `addDocuments` commits into an empty Work Session (`previousCount === 0`), dropping exactly **1** valid PDF switches `view` directly to `'editor'` (selecting that document); dropping **2+** PDFs switches `view` to `'queue'`. Dropping additional PDFs from inside the Queue or Editor preserves the current view.
- [ ] `DropZone.tsx` accepts file drops and file-picker selections even while `ensureRuntimeReady()` is still loading, displaying them in the intake status list (`Preparing runtime…`) and automatically processing them as soon as readiness resolves.
- [ ] During PDF intake (`src/lib/files.ts` / `src/pdf/`), SignLite inspects the PDF structure (bounded safely) for existing AcroForm `/Sig` signature fields (`hasExistingDigitalSignature: boolean` on `SessionDocument`).
- [ ] Documents with `hasExistingDigitalSignature === true` show an inline `Existing digital signature` warning tag in the Queue row and a dismissible/acknowledgeable review notice banner in the Editor warning that exporting invalidates existing digital signatures.
- [ ] Unhappy paths handled: if runtime preparation fails while files are queued, the intake list reports the failure cleanly with the Retry action; corrupt/encrypted PDFs still reject per-file without crashing `/Sig` inspection; 50-doc / 500-page / 500 MB ceilings remain enforced.
- [ ] Unit tests (`store.test.ts`, `dropzone.test.tsx`, `create-session-document.test.ts`, `files.test.ts`) and Playwright E2E tests (`intake-limits.spec.ts`, `sign-flow.spec.ts`, `queue.spec.ts`) cover every item above and pass.

## Notes

- Update any existing Playwright helper (e.g. `tests/e2e/helpers/fixtures.ts` `openQueuedDocument`) that previously assumed a single-PDF drop always stopped at the Queue view.
- Keep `/Sig` inspection read-only and non-blocking (never mutate `pdfBytes` at intake).

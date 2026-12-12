# 04: Upgrade signature capture with Bézier smoothing, ink colors, and upload background removal

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#4-upgraded-signature-capture-bézier-ink-ink-colors-background-removal) (AC-4.1 through AC-4.4)
Blocked by: 02
Size: medium

## Goal

Upgrade Draw, Type, and Upload signature creation so captured signatures look crisp and natural—smooth Bézier ink, selectable archival ink colors, stroke weight, and automatic white-paper background removal on uploaded images.

## Done when

- [x] `renderStrokes` in `src/components/library/canvas.ts` renders smooth midpoint quadratic Bézier curves while preserving pen-pressure width variation, stationary-tap dots, and single-pointer touch/cancellation safety. — pure `computeBezierSegments` (endpoints, midpoint joins, pressure widths, dots, malformed input) unit-tested in `tests/unit/canvas-ink.test.ts`; `renderStrokes` quadratic/dot rendering in `tests/unit/draw-pad.test.tsx` (`renders smooth midpoint quadratic curves through the stroke`, stationary-dot test); pen/touch safety kept green in E2E `pen-pressure.spec.ts` + `mobile-touch.spec.ts`.
- [x] `DrawPad.tsx` offers archival ink swatches (`Charcoal #141413`, `Fountain Blue #1B438A` default, `Archival Navy #0F2544`) and stroke weight (`Fine`, `Medium`, `Bold`), with a subtle dashed signature baseline guide inside the canvas wrapper. — `tests/unit/draw-pad.test.tsx` (`preselects Fountain Blue ink among the three archival swatches`, `offers Fine, Medium, and Bold stroke weight…`, `re-renders strokes in the selected ink and weight`, `shows a dashed baseline guide…`); swatch hexes live in `src/components/library/inks.ts` (canvas content constants).
- [x] `TypePad.tsx` offers the same 3 archival ink swatches and live Atelier Paper style cards using the locally bundled `.woff2` fonts (`SignLite Caveat`, `SignLite Homemade Apple`) with zero network requests. — `tests/unit/typepad.test.tsx` (`offers the three archival ink swatches…`, `renders live style cards from the bundled fonts and saves with the chosen ink`); fonts stay the bundled `public/fonts/*.woff2` faces via `src/index.css` `@font-face`; `renderTypedTextToCanvas` takes `fillStyle` for the chosen ink.
- [x] The Upload flow opens a dedicated Upload Signature modal with a live transparency-checkerboard preview, a `Remove white paper background` toggle (default on for opaque images), and a luminance cutoff sensitivity slider that converts light paper pixels to alpha before saving the metadata-stripped transparent PNG. — new `src/components/library/UploadPad.tsx` wired into `LibraryTray.tsx` + `SignatureDock.tsx`; pure `removeLightBackground` + `imageIsOpaque` unit-tested in `tests/unit/canvas-ink.test.ts`; component behavior in `tests/unit/upload-pad.test.tsx` (toggle defaults on/off, slider re-process, checkerboard preview, PNG save). EXIF stripping is inherent to the existing canvas→PNG re-encode (`canvasToPngBytes`), unchanged; E2E `pen-pressure.spec.ts` asserts the stored bytes carry a clean PNG header.
- [x] Unhappy paths handled: uploading non-PNG/JPEG or >10 MB files rejects with `STRINGS.errors['upload-invalid']` (or `upload-too-large`); oversized pixel dimensions remain clamped by `imagePolicy.ts`; empty draw/type pads keep Save disabled; font-load recovery still works. — `tests/unit/upload-pad.test.tsx` (invalid-type and oversized rejection, Save disabled), unchanged `tests/unit/image-policy.test.ts` clamps, unchanged empty-pad Save-disable tests in `draw-pad`/`typepad` suites, and `tests/unit/typepad.test.tsx` retry-recovery test (`refuses to save fallback typography and offers a retry that succeeds`).
- [x] Unit tests (`draw-pad.test.tsx`, `typepad.test.tsx`, `image-policy.test.ts`, `signatures.test.ts`) and Playwright E2E tests (`pen-pressure.spec.ts`, `mobile-touch.spec.ts`, `sign-flow.spec.ts`) cover every item above and pass. — named E2E runs green on this branch: desktop-chromium 9 passed (`pen-pressure` + `sign-flow` + `library-backup`), touch-chromium 3 passed (`mobile-touch`); unit suites green (see commit message for the final tally). `sign-flow.spec.ts` gained a `Type signature` dialog-hidden wait because the live style cards legitimately render the typed text twice.

## Notes

- Preserve all existing pointer-capture, concurrent touch ownership, and rotation-persistence guarantees verified in `mobile-touch.spec.ts` and `pen-pressure.spec.ts`.
- Keep luminance-to-alpha background removal pure inside `src/components/library/canvas.ts` so it is directly unit-testable.

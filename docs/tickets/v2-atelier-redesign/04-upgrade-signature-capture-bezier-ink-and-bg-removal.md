# 04: Upgrade signature capture with Bézier smoothing, ink colors, and upload background removal

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#4-upgraded-signature-capture-bézier-ink-ink-colors-background-removal) (AC-4.1 through AC-4.4)
Blocked by: 02
Size: medium

## Goal

Upgrade Draw, Type, and Upload signature creation so captured signatures look crisp and natural—smooth Bézier ink, selectable archival ink colors, stroke weight, and automatic white-paper background removal on uploaded images.

## Done when

- [ ] `renderStrokes` in `src/components/library/canvas.ts` renders smooth midpoint quadratic Bézier curves while preserving pen-pressure width variation, stationary-tap dots, and single-pointer touch/cancellation safety.
- [ ] `DrawPad.tsx` offers archival ink swatches (`Charcoal #141413`, `Fountain Blue #1B438A` default, `Archival Navy #0F2544`) and stroke weight (`Fine`, `Medium`, `Bold`), with a subtle dashed signature baseline guide inside the canvas wrapper.
- [ ] `TypePad.tsx` offers the same 3 archival ink swatches and live Atelier Paper style cards using the locally bundled `.woff2` fonts (`SignLite Caveat`, `SignLite Homemade Apple`) with zero network requests.
- [ ] The Upload flow opens a dedicated Upload Signature modal with a live transparency-checkerboard preview, a `Remove white paper background` toggle (default on for opaque images), and a luminance cutoff sensitivity slider that converts light paper pixels to alpha before saving the metadata-stripped transparent PNG.
- [ ] Unhappy paths handled: uploading non-PNG/JPEG or >10 MB files rejects with `STRINGS.errors['upload-invalid']`; oversized pixel dimensions remain clamped by `imagePolicy.ts`; empty draw/type pads keep Save disabled; font-load recovery still works.
- [ ] Unit tests (`draw-pad.test.tsx`, `typepad.test.tsx`, `image-policy.test.ts`, `signatures.test.ts`) and Playwright E2E tests (`pen-pressure.spec.ts`, `mobile-touch.spec.ts`, `sign-flow.spec.ts`) cover every item above and pass.

## Notes

- Preserve all existing pointer-capture, concurrent touch ownership, and rotation-persistence guarantees verified in `mobile-touch.spec.ts` and `pen-pressure.spec.ts`.
- Keep luminance-to-alpha background removal pure inside `src/components/library/canvas.ts` so it is directly unit-testable.

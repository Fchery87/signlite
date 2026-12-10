# 03: Fix editor WYSIWYG zoom scaling, multiline text, custom dates, and check/cross stamps

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#3-true-wysiwyg-editor-zoom-scaled-text-multiline-custom-dates-form-stamps) (AC-3.1 through AC-3.5)
Blocked by: 02
Size: medium

## Goal

Make the document editor genuinely WYSIWYG at all zoom levels, enable real multiline text entry and custom dates, add Checkmark (`✓`) and Cross (`✕`) form stamps, and refine the Atelier Paper contextual toolbar.

## Done when

- [ ] `PlacedTextBody` and the inline text editor in `src/components/editor/PlacedElement.tsx` scale font size, line height, and padding proportionally with viewport `scale` across `Fit`, `Width`, `100%`, and `150%` so on-screen preview matches exported PDF geometry within 1 PDF point.
- [ ] Editing a `text` Placement uses a multiline `<textarea>` (`Enter` adds a newline; `Escape` or blur commits) whose lines match `src/pdf/textLayout.ts` wrapping and truncation both on screen and in flattened PDFs.
- [ ] Selecting a `date` Placement exposes a native `<input type="date">` in the contextual toolbar alongside the format cycle control; `Placement` persists the chosen ISO date string (defaulting to today when created) and both preview and `src/pdf/flatten.ts` render that exact chosen date.
- [ ] `Placement['type']` supports `'check'` and `'cross'` stamps placed via the Editor right rail (`Form Fields & Stamps`), with full move/resize/nudge/duplicate/undo/every-page support and clean flattening into PDFs via `pdf-lib` vector paths or embedded crisp assets.
- [ ] Contextual element toolbar renders as a single-row floating pill on desktop (`Atelier Paper` styling) and wraps cleanly across the bottom on narrow/mobile viewports without clipping.
- [ ] Unhappy paths handled: empty text boxes are omitted at export; unsupported Unicode glyphs fail before writing with exact offending characters; date inputs ignore invalid/empty strings cleanly.
- [ ] Unit tests (`text-layout.test.ts`, `flatten.test.ts`, `work-session-editor.test.ts`, `placement-toolbar.test.tsx`) and Playwright E2E tests (`text-output.spec.ts`, `editor-ux.spec.ts`, `pdf-output.spec.ts`) cover every item above and pass.

## Notes

- Keep all mutations inside `src/lib/workSessionEditor.ts` through `src/stores/session.ts` (respect `architecture-boundary.test.ts`).
- Check how `resolvePlacementText` in `src/pdf/flatten.ts` separates `value` (ISO date or text) from `dateFormat` so custom dates don't break `resolvedAt` for unset dates.

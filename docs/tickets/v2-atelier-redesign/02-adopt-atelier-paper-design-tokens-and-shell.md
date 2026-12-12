# 02: Adopt Atelier Paper design tokens, shell, privacy audit modal, and copy hygiene

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md#2-atelier-paper-visual-system--clickable-zero-network-proof) (AC-2.1 through AC-2.3)
Blocked by: none
Size: medium

## Goal

Migrate the Tailwind theme, global CSS, UI primitives, and app shell to the **Atelier Paper** design system (`docs/design.md`, reference `prototypes/atelier-paper.html`), add the clickable zero-network verification pill/modal, and remove all hardcoded strings and off-palette classes.

## Done when

- [x] `tailwind.config.ts` and `src/index.css` implement the Atelier Paper palette (`#F6F4EF` mist, `#FFFFFF` surface, `#FAF8F4` surface-alt, `#E9E5DB` sunken well, `#171614` ink, `#6C685F` quiet, `#E0DCD2` / `#C9C3B6` borders, `#1B438A` accent / `#EDF2FA` accent-subtle, semantic success/warning/danger pairs), editorial system-serif headings (`display`, `h1`), radii (`5px`/`8px`/`12px`), and shadows (`card`, `page`, `modal`). (Contrast pairs verified numerically: lowest 5.05:1 quiet-on-mist, all AA.)
- [x] `src/components/ui/Button.tsx`, `Modal.tsx`, `Toast.tsx`, and header chrome in `src/App.tsx` match Atelier Paper styling and preserve WCAG 2.1 AA contrast and 44px coarse-pointer touch targets. (44px rule pre-existing in `index.css`; primary buttons moved to charcoal `ink`, danger variant added per design.)
- [x] The global header on Drop Zone and Queue includes the clickable `0 network requests · Offline ready` privacy chip that opens a focus-trapped Zero-Network Verification modal displaying CSP (`connect-src 'none'`), PDF action sanitization, and offline cache scope. (`src/components/PrivacyChip.tsx` + `src/lib/privacyProof.ts`; claims cross-checked against `public/_headers`, `src/pdf/exportPolicy.ts`, `scripts/pwa-build.mjs` by `tests/unit/privacy-proof.test.ts`; E2E `zero-network.spec.ts` chip→modal proof.)
- [x] All hardcoded UI copy and off-palette classes in `DrawPad.tsx` (`STRINGS.library.signatures.slice(0, -1)`, `text-slate-600`, `'Draw initials'`, `'Undo'`, `'Clear'`), `TypePad.tsx`, `EditorView.tsx`, and `DocumentQueue.tsx` are moved into `src/lib/strings.ts` and semantic design tokens. (Enforced going forward by `tests/unit/design-hygiene.test.ts`.)
- [x] Unhappy path handled: mobile (`390×844`) header and views render with zero horizontal overflow, no clipped primary Download button, and working `Pages`/`Tools` overlays. (Fixed a real overflow the chip introduced at ≤390px: header utilities row was `shrink-0` and refused to wrap; now `min-w-0` + `justify-end`. Verified 0px overflow at 360 and 390 widths.)
- [x] Unit tests and Playwright layout/accessibility/mobile E2E checks pass (`layout-height.spec.ts`, `accessibility.spec.ts`, `mobile-flow.spec.ts`, `zero-network.spec.ts`). (9/9 locally + full suites: 413/413 unit, 61/61 E2E desktop + touch Chromium; touch-webkit verdict comes from CI's `--with-deps` run.)

## Notes

- Reference prototype: `prototypes/atelier-paper.html` and `docs/design.md`.
- Keep all fonts local/system—do not introduce external Google Fonts links.
- This ticket unblocks Tickets 03, 04, 05, and 06 so they can run in parallel lanes.

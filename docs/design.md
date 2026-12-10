---
version: 2.0-atelier-paper
updated: 2026-12-07
name: SignLite — Atelier Paper
description: Warm archival stationery design system with editorial serif headlines, crisp white document sheets, charcoal-iron actions, and fountain-pen cobalt strictly reserved for active selection and signature ink.
referencePrototype: ../prototypes/atelier-paper.html
implementation:
  tokens: ../tailwind.config.ts
  globalStyles: ../src/index.css
  theme: light
colors:
  background: "#F6F4EF"
  surface: "#FFFFFF"
  surface-alt: "#FAF8F4"
  surface-sunken: "#E9E5DB"
  on-surface: "#171614"
  on-surface-muted: "#6C685F"
  border: "#E0DCD2"
  border-strong: "#C9C3B6"
  primary: "#171614"
  on-primary: "#FFFFFF"
  primary-hover: "#000000"
  accent: "#1B438A"
  accent-subtle: "#EDF2FA"
  success: "#1C6B42"
  success-subtle: "#EBF5EF"
  warning: "#8E5B08"
  warning-subtle: "#FBF4E4"
  error: "#B22B22"
  error-subtle: "#FCEEEB"
signatureInks:
  charcoal: "#141413"
  fountain-blue: "#1B438A"
  archival-navy: "#0F2544"
typography:
  sans: "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif"
  serif: "'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  display: { fontFamily: serif, fontSize: 36px, fontWeight: 600, lineHeight: 1.15, letterSpacing: -0.02em }
  h1: { fontFamily: serif, fontSize: 24px, fontWeight: 600, lineHeight: 1.2, letterSpacing: -0.015em }
  h2: { fontFamily: sans, fontSize: 15px, fontWeight: 600, lineHeight: 1.4 }
  body: { fontFamily: sans, fontSize: 13px, lineHeight: 1.5 }
  caption: { fontFamily: sans, fontSize: 11.5px, lineHeight: 1.45, letterSpacing: 0.01em }
  kicker: { fontFamily: sans, fontSize: 10.5px, fontWeight: 600, letterSpacing: 0.06em, textTransform: uppercase }
rounded:
  sm: 5px
  md: 8px
  lg: 12px
  pill: 999px
spacing:
  base: 4px
  common: [4px, 8px, 12px, 16px, 20px, 24px, 32px, 40px]
components:
  header:
    height: 54px
  button:
    variants: [primary, secondary, ghost, danger]
    sizes: { xs: 26px, sm: 32px, lg: 42px }
    coarsePointerMinHeight: 44px
  queue:
    maxWidth: 1360px
    desktopRightRail: 316px
    desktopBreakpoint: 1080px
  signature-preview:
    height: 96px
    maxImageHeight: 68px
    background: "#FCFBF8"
  editor:
    desktopColumns: "196px minmax(0,1fr) 292px"
    desktopBreakpoint: 1080px
  modal:
    maxWidth: 540px
    wideMaxWidth: 680px
  placement-handle:
    visibleSize: 9px
    coarsePointerTarget: 28px
shadows:
  card: "0 1px 2px rgba(23, 22, 20, 0.04)"
  page: "0 2px 6px rgba(23, 22, 20, 0.08), 0 14px 32px rgba(23, 22, 20, 0.08)"
  modal: "0 10px 28px rgba(23, 22, 20, 0.16)"
---

# SignLite Design System — Atelier Paper

Canonical visual and UX specification for SignLite v2. Supersedes the 2026-11-02 monochrome-only spec and the removed `docs/design.html` preview. Interactive visual reference: [prototypes/atelier-paper.html](../prototypes/atelier-paper.html) (and comparison gallery in [prototypes/index.html](../prototypes/index.html)).

## 1. Visual Direction & Principles

**Atelier Paper** models SignLite after archival legal stationery and tactile Swiss instruments—never generic SaaS templates, neon gradients, or decorative chrome.

1. **Paper is the hero.** White PDF sheets (`#FFFFFF`) sit in a recessed warm-linen drafting well (`#E9E5DB`) with a physical soft drop shadow (`shadow-page`), making every document feel crisp and immediately legible.
2. **Quiet monochrome chrome, intentional fountain-pen accent.** Primary buttons and typography remain deep charcoal-iron (`#171614`) on warm cotton paper (`#F6F4EF`). **Archival fountain-pen cobalt (`#1B438A`)** is reserved strictly for active selection states, armed-tool focus, interactive links, and optional blue signature ink—never for loud marketing banners.
3. **Editorial gravitas paired with utilitarian density.** Display titles, brand wordmark, and modal headings use a crisp system editorial serif (`Iowan Old Style` / `Palatino Linotype` / `Georgia`—zero external web-font requests), while tables, controls, and tool rails stay tight, tabular, and scannable in system sans + monospace.
4. **Anti-slop rule.** No purple/violet accents, no glassmorphism, no animated hero gimmicks, no exclamation-mark copy, no raw off-palette Tailwind utilities (`text-slate-*`, etc.).

## 2. Color Tokens

| Design Role | Tailwind Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| App background | `mist` | `#F6F4EF` | Warm cotton paper app backdrop |
| Elevated surface | `surface` | `#FFFFFF` | Cards, panels, header, modals, PDF sheets |
| Subtle surface | `surface-alt` | `#FAF8F4` | Table headers, modal footers, preset tiles, secondary wells |
| Canvas well | `sunken` | `#E9E5DB` | Recessed linen drafting backdrop behind PDF pages |
| Primary ink | `ink` | `#171614` | Primary text, primary button background, brand mark |
| Muted ink | `quiet` | `#6C685F` | Metadata, helper copy, table headers, secondary labels |
| Hairline border | `line` | `#E0DCD2` | Card borders, dividers, table rules |
| Strong border | `line-strong` | `#C9C3B6` | Input borders, dashed dropzone outline, secondary buttons |
| Focus / ink accent | `accent` | `#1B438A` | Active selection outlines, resize handles, armed state, active thumbnails, links |
| Accent tint | `accent-subtle` | `#EDF2FA` | Selected table rows, active tool/thumbnail backgrounds, armed banner |
| Success | `success` / `success-subtle` | `#1C6B42` / `#EBF5EF` | Signed badges, zero-network status dot, compatible batch rows |
| Warning | `warning` / `warning-subtle` | `#8E5B08` / `#FBF4E4` | Needs-review status, existing digital-signature alerts |
| Danger | `danger` / `danger-subtle` | `#B22B22` / `#FCEEEB` | Destructive actions, errors, delete controls |

### Signature Ink Swatches (User Content)
Draw and Type capture pads offer three archival ink presets rendered directly into transparent signature PNGs:
- **Charcoal:** `#141413`
- **Fountain Blue:** `#1B438A` (default—distinguishes signed copies from black-and-white originals)
- **Archival Navy:** `#0F2544`

## 3. Typography, Spacing & Elevation

- **Zero external font fetches.** UI typography relies solely on high-craft native font stacks (`--font-serif`, `--font-sans`, `--font-mono`). Signature script fonts (`Caveat`, `Homemade Apple`) are bundled locally in `public/fonts/` (target `.woff2` format) and used exclusively for typed signatures.
- **Hierarchy:**
  - `display` (36px / 600 / serif): Drop Zone headline.
  - `h1` (24px / 600 / serif): Queue title, modal headers (20px).
  - `h2` (15px / 600 / sans): Panel titles, document filenames.
  - `body` (13px / 400–500 / sans): Table cells, controls, working copy.
  - `caption` (11.5px / 400–500 / sans): Badges, helper text, page captions.
  - `kicker` (10.5px / 600 / uppercase / `+0.06em`): Rail section headers and card eyebrows.
  - `mono` (11–11.5px / monospace): Page counts, storage sizes, keyboard shortcut keycaps (`kbd`).
- **Radii:** `5px` (`sm` buttons, inputs, pills), `8px` (`md` panels, cards), `12px` (`lg` drop zone, modals, floating toolbars), `999px` (status pills & privacy verification chip).
- **Elevation:** Flat 1px hairline borders for stationary panels (`shadow-card`), physical soft elevation for PDF sheets (`shadow-page`), and deeper elevation only for floating toolbars, selection bars, toasts, and modals (`shadow-modal`).

## 4. Screen & Flow Specifications

### Global Header (54px)
- **Drop Zone / Queue:** Brand mark (`S` serif tile + `SignLite` serif wordmark) + optional session count & `Saved.` durability status on the left; clickable **`0 network requests · Offline ready`** privacy audit pill, **Local data**, and **`?`** shortcuts on the right.
- **Editor:** `← Documents` | truncated filename + page count + inline `Digital sig` warning (when `/Sig` detected) + `Saved.` | centered `Fit / Width / 100% / 150%` segmented zoom + Undo/Redo | `Copy to N docs` (when session has ≥2 docs) + `?` + primary **Download PDF**.

### Screen 1: Drop Zone (Intake Home)
- **Resumable session bar** docked beneath the header when a prior Work Session exists (`Resume session` / `Start fresh`).
- **Non-blocking drop card:** Dashed warm-stone frame (`#C9C3B6`, shifts to `#1B438A` on drag-over) with clear single-vs-batch routing behavior:
  - Dropping **1 PDF** routes directly to the **Editor** (fast path).
  - Dropping **2+ PDFs** routes to the **Batch Document Queue**.
  - Drops accepted immediately while the PDF runtime warms in the background (no artificial lockout).
- **Two-column Home Dock below drop card:**
  - **Saved Signature Library card:** Shows the active signature on a warm paper well (`#FCFBF8`) with Draw / Type / Upload buttons and backup status link.
  - **Reusable Placement Presets card:** Lists saved recurring layouts (e.g., *Residential Lease Renewal*) for one-click reuse.

### Screen 2: Batch Document Queue
- **Promoted 2-Step Batch Workflow Strip** (bordered left in `#1B438A`):
  - Shows explicit progress (`1. Place elements on one doc → 2. Copy placements to stack (supports Last Page anchor) → 3. Download signed ZIP`) with a primary CTA button (`Copy layout from <source> to all`) instead of burying template copying inside an overflow menu.
- **Main Queue Table** (`1fr` beside `316px` right rail on ≥1080px):
  - Filters (`All`, `Placed`, `Review`, `Signed`) with counts + filename search.
  - Rows show checkbox, reorder handle, clickable filename, metadata + inline **`Existing digital signature`** warning tag where detected, tabular page count (`3p`, `4p`, `5p`), status pill, and direct `Copy to all` + `Sign / Edit / Review` actions.
- **Right Rail (`316px`):** Active Signature Card (Draw / Type / Upload / Switch), Saved Placement Presets Card (`Apply`), and compact Local-Only Guarantee disclosure.
- **Floating Dark Selection Bar:** Appears when ≥1 rows are checked: selected count, Apply Preset, Download Selected ZIP, Clear.

### Screen 3: WYSIWYG Document Editor
- **Three-column desktop layout (`196px | minmax(0, 1fr) | 292px`):**
  - **Left Rail:** Compact paper-style **Page Thumbnails** (highlighting active page in `#1B438A` with placement count pill and `Last` tag) + **Placed Elements** list showing each element's Page Anchor (`Last p` or `P1`).
  - **Center Drafting Stage (`#E9E5DB`):** Multi-page white PDF sheets with click-to-place armed mode, 4-corner resize handles, drag-to-move, arrow-key nudge, and **true zoom-scaled text rendering** (text, dates, padding, and inline `<textarea>` scale proportionally with `scale`).
  - **Floating Contextual Element Toolbar** (single-row pill centered at bottom on desktop; full-width wrapped dock on mobile): Element badge, `Edit multiline` (text) or native `<input type="date">` + `Format` cycle (date) + font-size input, **`Anchor: Last page ↔ Page N`** toggle, `Every page`, `Duplicate`, and `Delete`.
  - **Right Rail:** Signatures (with `+ Draw`, `Type`, `Img`), Initials, **Form Fields & Stamps** (`Date`, `Text`, `Check ✓`, `Cross ✕`), **Batch & Presets** (`Copy placements to all`, `Save layout as reusable preset`), and library backup footer.

### Modals
- **Draw Signature Modal:** Signature/Initials segmented toggle, 3 ink color swatches (Charcoal / Fountain Blue / Archival Navy), Fine/Medium/Bold stroke weight, smooth quadratic Bézier HTML5 canvas with subtle dashed baseline guide, Undo stroke / Clear / Save.
- **Type Signature Modal:** Signature/Initials toggle, ink color swatches, name input, live local-font style cards (`Caveat`, `Homemade Apple`), Save.
- **Upload Signature Modal:** Signature/Initials toggle, **Remove white paper background** checkbox + live sensitivity slider over a transparency checkerboard, metadata-stripping canvas re-encode.
- **Copy Placements Across Batch Modal (`680px`):** Prominent **Page anchoring toggle (`Anchor to Last Page` vs `Exact Page #`)** with live per-document compatibility preview showing exact target pages across variable-length stacks.
- **Local Data & Backups / Zero-Network Verification / Keyboard Shortcuts Modals:** Crisp 2×2 tabular metric cards, JSON backup export/import, guarded history/full clear, and shortcut keycap reference.

### Responsive / Mobile (`390px`)
- Below `1080px`, left and right editor rails collapse into full-height overlays opened by compact header buttons (`Pages`, `Tools`), keeping the PDF canvas at full viewport width.
- Header trims secondary metadata (`3 pages`, `Saved.`, `PDF` suffix) so `← Title | Pages | Tools | Download` fits cleanly at `390px` with zero horizontal overflow.
- Touch targets obey `44px` minimum height on `pointer: coarse`, and resize handles expand to `28px` hit targets.

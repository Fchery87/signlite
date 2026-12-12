/** Archival signature ink presets. These are canvas CONTENT colors painted
 *  into transparent signature PNGs (docs/design.md "Signature Ink Swatches"),
 *  not UI tokens: they are applied as literal hex values in drawing code.
 *  Fountain Blue is the default so signed copies stand apart from
 *  black-and-white originals. */
export const SIGNATURE_INKS = [
  { id: 'charcoal', hex: '#141413' },
  { id: 'fountain-blue', hex: '#1B438A' },
  { id: 'archival-navy', hex: '#0F2544' }
] as const;

export type SignatureInkId = (typeof SIGNATURE_INKS)[number]['id'];

export const DEFAULT_SIGNATURE_INK: string = SIGNATURE_INKS[1].hex;

/** Base stroke widths in canvas pixels for the Fine/Medium/Bold weights. */
export const STROKE_WEIGHTS = { fine: 3.5, medium: 6, bold: 9 } as const;

export type StrokeWeightId = keyof typeof STROKE_WEIGHTS;

export const STROKE_WEIGHT_IDS: StrokeWeightId[] = ['fine', 'medium', 'bold'];

export const DEFAULT_STROKE_WEIGHT: StrokeWeightId = 'medium';

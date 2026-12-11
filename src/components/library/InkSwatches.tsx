import { STRINGS } from '../../lib/strings';
import { SIGNATURE_INKS } from './inks';

const INK_LABELS: Record<(typeof SIGNATURE_INKS)[number]['id'], string> = {
  charcoal: STRINGS.library.inks.charcoal,
  'fountain-blue': STRINGS.library.inks.fountainBlue,
  'archival-navy': STRINGS.library.inks.archivalNavy
};

type InkSwatchesProps = {
  value: string;
  onChange: (hex: string) => void;
};

/** The three archival ink swatches shared by the Draw and Type pads. The
 *  swatch fill previews the ink as canvas content, so it is painted with the
 *  literal content hex rather than a UI token. */
export function InkSwatches({ value, onChange }: InkSwatchesProps) {
  return (
    <div role="group" aria-label={STRINGS.library.inks.label} className="flex items-center gap-2">
      {SIGNATURE_INKS.map((ink) => (
        <button
          key={ink.id}
          type="button"
          aria-pressed={value === ink.hex}
          aria-label={INK_LABELS[ink.id]}
          title={INK_LABELS[ink.id]}
          onClick={() => onChange(ink.hex)}
          className={`focus-ring h-9 w-9 rounded-full border transition ${
            value === ink.hex
              ? 'border-accent ring-2 ring-accent ring-offset-1 ring-offset-mist'
              : 'border-line-strong'
          }`}
          style={{ backgroundColor: ink.hex }}
        />
      ))}
    </div>
  );
}

import { useState } from 'react';
import { Modal } from './ui';
import { PRIVACY_PROOF } from '../lib/privacyProof';

/** The header privacy pill and its verification modal (spec AC-2.2). The
 *  claims come from PRIVACY_PROOF, whose every item is cross-checked against
 *  its enforcing artifact by tests/unit/privacy-proof.test.ts. */
export function PrivacyChip() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="focus-ring inline-flex min-h-[32px] cursor-pointer items-center gap-2 rounded-full border border-line bg-surface-alt px-3 py-1 text-caption font-medium text-ink transition-colors hover:border-line-strong"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="privacy-chip"
        onClick={() => setOpen(true)}
      >
        <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
        {PRIVACY_PROOF.chip}
      </button>
      <Modal open={open} title={PRIVACY_PROOF.title} onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <p className="text-body text-quiet">{PRIVACY_PROOF.intro}</p>
          {PRIVACY_PROOF.items.map((item) => (
            <div key={item.key} className="rounded-lg border border-line bg-surface-alt p-3">
              <p className="text-h2 text-ink">{item.title}</p>
              <p className="mt-1 text-body text-ink">{item.body}</p>
              <p className="mt-2 font-mono text-caption text-quiet">{item.source}</p>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}

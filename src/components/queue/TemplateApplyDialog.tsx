import { useState } from 'react';
import { STRINGS } from '../../lib/strings';
import { selectEditingBlocked, useSessionStore } from '../../stores/session';
import { Button, Modal } from '../ui';

type TemplateApplyDialogProps = {
  sourceDocId: string | null;
  sourceFileName: string;
  onClose: () => void;
  onToast: (message: string) => void;
};

export function TemplateApplyDialog({ sourceDocId, sourceFileName, onClose, onToast }: TemplateApplyDialogProps) {
  const previewApplyTemplatePlacements = useSessionStore((state) => state.previewApplyTemplatePlacements);
  const applyTemplatePlacements = useSessionStore((state) => state.applyTemplatePlacements);
  const mutationLocked = useSessionStore(selectEditingBlocked);
  const [anchorMode, setAnchorMode] = useState<'fixed' | 'last'>('last');
  const preview = sourceDocId ? previewApplyTemplatePlacements(sourceDocId, anchorMode) : null;
  const overwriteCount = preview?.targets.filter((target) => target.overwritesPlacements || target.endsSignedState).length ?? 0;

  const apply = () => {
    if (!sourceDocId || !preview) return;
    const result = applyTemplatePlacements(sourceDocId, preview);
    if (!result.ok) {
      onToast(result.error === 'stale-preview' ? STRINGS.batch.stalePreview : STRINGS.editor.placementFailed);
      return;
    }
    if (result.appliedDocIds.length > 0 && result.needsReviewDocIds.length > 0) {
      onToast(STRINGS.batch.appliedAndReviewSummary(result.appliedDocIds.length, result.needsReviewDocIds.length));
    } else if (result.appliedDocIds.length > 0) {
      onToast(STRINGS.batch.appliedSummary(result.appliedDocIds.length));
    } else {
      onToast(STRINGS.batch.reviewSummary(result.needsReviewDocIds.length));
    }
    onClose();
  };

  return (
    <Modal open={sourceDocId !== null} title={STRINGS.queue.templateTitle(sourceFileName)} onClose={onClose}>
      <div className="space-y-4">
        <div role="group" aria-label={STRINGS.queue.anchorLast} className="flex gap-1 bg-sunken p-0.5">
          {([
            ['last', STRINGS.queue.anchorLast],
            ['fixed', STRINGS.queue.anchorFixed]
          ] as Array<['last' | 'fixed', string]>).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={anchorMode === value}
              onClick={() => setAnchorMode(value)}
              className={`focus-ring h-7 flex-1 px-2 text-caption transition-colors ${
                anchorMode === value ? 'border border-accent bg-accent-subtle font-medium text-accent' : 'border border-transparent text-quiet hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-caption leading-5 text-quiet">{STRINGS.queue.anchorHint}</p>
        <p className="text-body leading-6 text-quiet">
          {preview ? STRINGS.queue.templateBody(preview.targets.length) : STRINGS.queue.templateNothing}
        </p>
        {overwriteCount > 0 ? <p className="text-caption text-warning">{STRINGS.batch.replaceBody(overwriteCount)}</p> : null}
        {preview && preview.targets.length > 0 ? (
          <ul className="max-h-48 space-y-2 overflow-auto border-y border-line py-2">
            {preview.targets.map((target) => (
              <li key={target.docId} className="flex items-start justify-between gap-3 text-caption">
                <span className="min-w-0 truncate font-medium text-ink">{target.fileName}</span>
                <span className="shrink-0 text-right text-quiet">
                  {target.needsReviewReason
                    ?? (target.endsSignedState ? STRINGS.batch.signedWillEnd : target.overwritesPlacements ? STRINGS.batch.placementsWillReplace : STRINGS.queue.readyToSign)}
                </span>
                <span className="w-20 shrink-0 text-right font-mono text-quiet" data-testid="target-page">
                  {target.needsReviewReason
                    ? STRINGS.queue.review
                    : `${STRINGS.queue.targetPageLabel}: ${target.mappedLastPage !== undefined ? STRINGS.queue.targetPageLast(target.mappedLastPage + 1) : '—'}`}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{STRINGS.buttons.cancel}</Button>
          <Button disabled={!preview || mutationLocked} onClick={apply}>
            {STRINGS.queue.templateConfirm(preview?.targets.length ?? 0)}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

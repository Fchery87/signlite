import type { Placement, SessionDocument } from '../../db/schema';
import { placementLabel, placementSummary } from '../../lib/placements';
import { STRINGS } from '../../lib/strings';
import { selectEditingBlocked, useSessionStore } from '../../stores/session';

type ElementsPanelProps = {
  document: SessionDocument;
  selectedPlacementId: string | null;
  onSelect: (placement: Placement) => void;
};

export function ElementsPanel({ document, selectedPlacementId, onSelect }: ElementsPanelProps) {
  const removePlacement = useSessionStore((state) => state.removePlacement);
  const mutationLocked = useSessionStore(selectEditingBlocked);

  return (
    <div className="min-h-0 shrink-0 rounded-lg border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h2 text-ink">{STRINGS.editor.elementsTitle}</h2>
        <span className="text-caption text-quiet">{document.placements.length}</span>
      </div>
      <div className="mt-3 max-h-64 space-y-2 overflow-auto">
        {document.placements.length === 0 ? (
          <p className="text-caption text-quiet">{STRINGS.editor.elementsEmpty}</p>
        ) : (
          document.placements.map((placement) => (
            <div
              key={placement.id}
              className={`flex items-center justify-between gap-2 rounded-md border p-2 ${
                placement.id === selectedPlacementId ? 'border-accent bg-accent-subtle' : 'border-line bg-surface'
              }`}
            >
              <button
                type="button"
                className="focus-ring min-w-0 flex-1 text-left"
                aria-pressed={placement.id === selectedPlacementId}
                onClick={() => onSelect(placement)}
              >
                <span className="block truncate text-body text-ink">{placementSummary(placement)}</span>
                <span className="block text-caption text-quiet">
                  {STRINGS.editor.elementPageLabel(placement.pageIndex + 1)}
                  {placement.anchor === 'last' ? ` · ${STRINGS.editor.anchorLastTag}` : null}
                </span>
              </button>
              <button
                type="button"
                aria-label={STRINGS.editor.deleteElement(placementLabel(placement.type), placement.pageIndex + 1)}
                className="focus-ring px-2 py-1 text-caption text-quiet hover:text-danger"
                disabled={mutationLocked}
                onClick={() => removePlacement(document.docId, placement.id)}
              >
                {STRINGS.buttons.delete}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

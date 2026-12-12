import { useEffect, useState } from 'react';
import { listPresets, deletePreset, renamePreset } from '../../lib/presets';
import type { PlacementPreset } from '../../db/schema';
import { Button } from '../ui';
import { STRINGS } from '../../lib/strings';

type PresetDockProps = {
  onToast: (message: string) => void;
  onApply: (preset: PlacementPreset) => void;
  /** Apply label reflects the target cohort (selected docs vs all). */
  applyLabel: string;
  canApply: boolean;
  refreshKey?: number;
  /** Queue rail embeds save controls; the Home Dock is read/apply-only. */
  onSave?: (name: string, sourceDocId: string) => void;
  saveDocId?: string;
  saveDisabled?: boolean;
};

/** Saved Placement Presets card: shared by the Queue Right Rail and the
 *  Drop Zone Home Dock. Application strategy is decided by the parent. */
export function PresetDock({ onToast, onApply, applyLabel, canApply, refreshKey, onSave, saveDocId, saveDisabled }: PresetDockProps) {
  const [presets, setPresets] = useState<PlacementPreset[]>([]);
  const [name, setName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const refresh = async () => setPresets(await listPresets());
  useEffect(() => { void refresh(); }, [refreshKey]);

  const apply = (preset: PlacementPreset) => {
    if (!canApply) return;
    onApply(preset);
  };

  const remove = async (id: string) => {
    if (await deletePreset(id)) onToast(STRINGS.queue.presetDeleted);
    await refresh();
  };

  const commitRename = async (id: string) => {
    if (renamingId === null) return;
    try {
      const renamed = await renamePreset(id, renameValue);
      if (renamed) onToast(STRINGS.queue.presetRenamed);
    } catch (error) {
      onToast(error instanceof Error ? error.message : STRINGS.queue.presetRenamed);
      return;
    }
    setRenamingId(null);
    await refresh();
  };

  return (
    <div className="surface-card p-4" data-testid="preset-dock">
      <p className="text-body font-medium text-ink">{STRINGS.queue.presetsTitle}</p>
      {presets.length === 0 ? (
        <p className="mt-2 text-caption leading-5 text-quiet">{STRINGS.queue.presetsEmpty}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {presets.map((preset) => (
            <li key={preset.id} className="rounded-lg border border-line bg-surface-alt p-2.5">
              {renamingId === preset.id ? (
                <div className="flex items-center gap-1">
                  <input
                    value={renameValue}
                    aria-label={STRINGS.queue.presetRename}
                    onChange={(event) => setRenameValue(event.target.value)}
                    className="focus-ring min-w-0 flex-1 rounded-sm border border-line-strong bg-surface px-1.5 py-1 text-caption text-ink"
                  />
                  <Button variant="secondary" onClick={() => void commitRename(preset.id)}>{STRINGS.buttons.save}</Button>
                </div>
              ) : (
                <>
                  <p className="truncate text-body font-medium text-ink" title={preset.name}>{preset.name}</p>
                  <p className="text-caption text-quiet">{STRINGS.queue.presetPlacements(preset.placements.length)}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <Button variant="secondary" disabled={!canApply} onClick={() => apply(preset)}>{applyLabel}</Button>
                    <Button
                      variant="ghost"
                      onClick={() => { setRenamingId(preset.id); setRenameValue(preset.name); }}
                    >
                      {STRINGS.queue.presetRename}
                    </Button>
                    <Button variant="ghost" onClick={() => void remove(preset.id)}>{STRINGS.buttons.delete}</Button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {onSave && saveDocId ? (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-caption leading-5 text-quiet">{STRINGS.queue.saveLayout}</p>
          <div className="mt-1.5 flex items-center gap-1">
            <input
              value={name}
              placeholder={STRINGS.queue.presetNamePlaceholder}
              aria-label={STRINGS.queue.presetNamePlaceholder}
              onChange={(event) => setName(event.target.value)}
              className="focus-ring min-w-0 flex-1 rounded-sm border border-line-strong bg-surface px-1.5 py-1 text-caption text-ink placeholder:text-quiet"
            />
            <Button
              disabled={saveDisabled || !name.trim()}
              onClick={() => {
                onSave(name.trim(), saveDocId);
                setName('');
                void refresh();
              }}
            >
              {STRINGS.buttons.save}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

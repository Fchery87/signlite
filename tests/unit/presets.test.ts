import { beforeEach, describe, expect, it } from 'vitest';
import { deletePreset, listPresets, renamePreset, savePreset } from '../../src/lib/presets';
import type { Placement, SignatureSnapshotMap } from '../../src/db/schema';

const PNG_1x1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7WQAAAAASUVORK5CYII='),
  (value) => value.charCodeAt(0)
).buffer;

const SNAPSHOTS: SignatureSnapshotMap = {
  'snap-1': { id: 'snap-1', kind: 'signature', pngBytes: PNG_1x1, width: 1, height: 1 }
};

const PLACEMENTS: Placement[] = [
  { id: 'p1', type: 'signature', snapshotId: 'snap-1', pageIndex: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.1, anchor: 'last' },
  { id: 'p2', type: 'date', pageIndex: 0, x: 0.1, y: 0.3, w: 0.25, h: 0.06, value: 'yyyy-MM-dd', fontSize: 12 }
];

beforeEach(async () => {
  for (const preset of await listPresets()) await deletePreset(preset.id);
});

describe('placement presets (prefs store)', () => {
  it('saves, lists, renames, and deletes presets', async () => {
    const saved = await savePreset('Residential Lease Renewal', PLACEMENTS, SNAPSHOTS);
    expect(saved.id).toBeTruthy();
    expect(saved.name).toBe('Residential Lease Renewal');
    expect(saved.placements).toHaveLength(2);
    // The preset owns its snapshot pool so signatures survive source deletion.
    expect(Object.keys(saved.snapshots)).toContain('snap-1');

    expect((await listPresets()).map((preset) => preset.id)).toEqual([saved.id]);

    const renamed = await renamePreset(saved.id, 'NDA Pack');
    expect(renamed?.name).toBe('NDA Pack');

    await deletePreset(saved.id);
    expect(await listPresets()).toEqual([]);
  });

  it('rejects blank names and over-limit placements', async () => {
    await expect(savePreset('   ', PLACEMENTS, SNAPSHOTS)).rejects.toThrow();
    const many: Placement[] = Array.from({ length: 101 }, (_, index) => ({
      id: `p${index}`, type: 'text', pageIndex: 0, x: 0.1, y: 0.1, w: 0.1, h: 0.05, value: 'x'
    }));
    await expect(savePreset('Too many', many, {})).rejects.toThrow();
  });

  it('enforces the preset count ceiling', async () => {
    for (let index = 0; index < 50; index += 1) {
      await savePreset(`Preset ${index}`, [], {});
    }
    await expect(savePreset('One too many', [], {})).rejects.toThrow();
    expect((await listPresets()).length).toBe(50);
  });
});

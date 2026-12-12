import { openSignliteDb, type Prefs, type Placement, type PlacementPreset, type SignatureSnapshotMap } from '../db/schema';
import { STRINGS } from './strings';

export const MAX_PRESETS = 50;
export const MAX_PRESET_PLACEMENTS = 100;
const MAX_NAME_LENGTH = 100;

let memoryPresets: PlacementPreset[] | null = null;

async function readPresets(): Promise<PlacementPreset[]> {
  if (memoryPresets) return memoryPresets;
  try {
    const db = await openSignliteDb();
    const prefs = ((await db.get('prefs', 'prefs')) ?? {}) as { placementPresets?: PlacementPreset[] };
    return prefs.placementPresets ?? [];
  } catch {
    return [];
  }
}

async function writePresets(presets: PlacementPreset[]) {
  if (memoryPresets) {
    memoryPresets = presets;
    return;
  }
  try {
    const db = await openSignliteDb();
    const prefs = ((await db.get('prefs', 'prefs')) ?? {}) as Partial<Prefs>;
    const next: Prefs = { dateFormat: prefs.dateFormat ?? 'MMM d, yyyy', ...prefs, placementPresets: presets };
    await db.put('prefs', next, 'prefs');
  } catch {
    memoryPresets = presets;
  }
}

/** Forces the in-memory preset mirror on for the current process. Used by
 *  local-data reset flows and tests; IDB stays untouched. */
export function useMemoryPresets() {
  memoryPresets = memoryPresets ?? [];
}

export function resetMemoryPresets() {
  memoryPresets = null;
}

export async function listPresets(): Promise<PlacementPreset[]> {
  const presets = await readPresets();
  return [...presets].sort((left, right) => right.createdAt - left.createdAt);
}

function validateInputs(name: string, placements: Placement[], snapshots: SignatureSnapshotMap) {
  if (!name.trim() || name.trim().length > MAX_NAME_LENGTH) {
    throw new Error(STRINGS.preset.invalidName);
  }
  if (placements.length > MAX_PRESET_PLACEMENTS) {
    throw new Error(STRINGS.preset.tooManyPlacements);
  }
  const referenced = new Set(placements.filter((placement) => placement.snapshotId).map((placement) => placement.snapshotId!));
  for (const snapshotId of referenced) {
    if (!snapshots[snapshotId]) throw new Error(STRINGS.preset.missingSnapshot);
  }
}

export async function savePreset(name: string, placements: Placement[], snapshots: SignatureSnapshotMap): Promise<PlacementPreset> {
  validateInputs(name, placements, snapshots);
  const presets = await readPresets();
  if (presets.length >= MAX_PRESETS) {
    throw new Error(STRINGS.preset.tooManyPresets);
  }
  // The preset owns a copy of every snapshot its placements reference, so it
  // survives deletion of the source library items and re-interns into any
  // session that applies it.
  const pool: SignatureSnapshotMap = {};
  for (const snapshotId of referencedSnapshotIds(placements)) {
    pool[snapshotId] = { ...snapshots[snapshotId] };
  }
  const preset: PlacementPreset = {
    id: crypto.randomUUID(),
    name: name.trim(),
    createdAt: Date.now(),
    placements: placements.map((placement) => ({ ...placement })),
    snapshots: pool
  };
  await writePresets([...presets, preset]);
  return preset;
}

function referencedSnapshotIds(placements: Placement[]): string[] {
  return [...new Set(placements.filter((placement) => placement.snapshotId).map((placement) => placement.snapshotId!))];
}

export async function renamePreset(id: string, name: string): Promise<PlacementPreset | null> {
  if (!name.trim() || name.trim().length > MAX_NAME_LENGTH) {
    throw new Error(STRINGS.preset.invalidName);
  }
  const presets = await readPresets();
  const preset = presets.find((item) => item.id === id);
  if (!preset) return null;
  const renamed = { ...preset, name: name.trim() };
  await writePresets(presets.map((item) => (item.id === id ? renamed : item)));
  return renamed;
}

export async function deletePreset(id: string): Promise<boolean> {
  const presets = await readPresets();
  if (!presets.some((preset) => preset.id === id)) return false;
  await writePresets(presets.filter((preset) => preset.id !== id));
  return true;
}

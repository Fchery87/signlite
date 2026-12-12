import { deleteAsset, exportLibrary, getAsset, importLibrary, listAssets, saveAsset, updateAsset } from '../../src/db/signatures';
import { deletePreset, listPresets, savePreset } from '../../src/lib/presets';
import type { Placement, SignatureSnapshotMap } from '../../src/db/schema';

const PNG_1x1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7WQAAAAASUVORK5CYII='),
  (value) => value.charCodeAt(0)
).buffer;

const SNAPSHOTS: SignatureSnapshotMap = {
  'snap-1': { id: 'snap-1', kind: 'signature', pngBytes: PNG_1x1, width: 1, height: 1 }
};

const PRESET_PLACEMENTS: Placement[] = [
  { id: 'p1', type: 'signature', snapshotId: 'snap-1', pageIndex: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.1, anchor: 'last' }
];
import * as schema from '../../src/db/schema';
import { deflateSync } from 'node:zlib';

async function clearLibrary() {
  const assets = await listAssets();
  await Promise.all(assets.map((asset) => deleteAsset(asset.id)));
}

async function readBlobText(blob: Blob) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read blob.'));
    reader.readAsText(blob);
  });
}

describe('signature store', () => {
  beforeEach(async () => {
    await clearLibrary();
  });

  it('saves, lists, renames, and deletes assets', async () => {
    const asset = await saveAsset({
      kind: 'signature',
      source: 'drawn',
      pngBytes: new Uint8Array([1, 2, 3]).buffer,
      width: 100,
      height: 50,
      label: 'Signature'
    });

    await updateAsset(asset.id, { label: 'Updated signature', lastUsedAt: asset.lastUsedAt + 1000 });

    const listed = await listAssets();
    expect(listed.find((item) => item.id === asset.id)).toMatchObject({ label: 'Updated signature' });

    await deleteAsset(asset.id);
    const remaining = await listAssets();
    expect(remaining.some((item) => item.id === asset.id)).toBe(false);
  });

  it('round-trips export and import with identical bytes', async () => {
    await saveAsset({
      kind: 'initials',
      source: 'typed',
      pngBytes: new Uint8Array(pngBytes(80, 40)).buffer as ArrayBuffer,
      width: 80,
      height: 40,
      typedText: 'NN',
      typedFont: 'cursive',
      label: 'NN'
    });

    const exportBlob = await exportLibrary();
    const exportedText = await readBlobText(exportBlob);

    await clearLibrary();
    await importLibrary(new File([exportedText], 'library.json', { type: 'application/json' }));

    const [restored] = await listAssets();
    expect(restored).toBeDefined();
    expect(new Uint8Array(restored!.pngBytes)).toEqual(pngBytes(80, 40));
    expect(restored!.typedText).toBe('NN');
  });

  it('requests persistent storage when saving a library item', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persist }
    });

    await saveAsset({
      kind: 'signature',
      source: 'drawn',
      pngBytes: new Uint8Array([1, 2]).buffer,
      width: 20,
      height: 10,
      label: 'Durability check'
    });

    expect(persist).toHaveBeenCalledOnce();
  });

  it('keeps quota-failed assets available for the current session', async () => {
    const quotaError = new DOMException('Quota exceeded', 'QuotaExceededError');
    const openDbSpy = vi.spyOn(schema, 'openSignliteDb').mockResolvedValue({
      put: vi.fn().mockRejectedValue(quotaError),
      transaction: vi.fn(() => { throw quotaError; }),
      getAll: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      delete: vi.fn().mockResolvedValue(undefined)
    } as unknown as Awaited<ReturnType<typeof schema.openSignliteDb>>);

    await expect(
      saveAsset({
        kind: 'signature',
        source: 'uploaded',
        pngBytes: new Uint8Array([4, 5, 6]).buffer,
        width: 40,
        height: 20,
        label: 'Quota fallback'
      })
    ).rejects.toThrow("Couldn't save — browser storage is full.");

    const listed = await listAssets();
    expect(listed.map((asset) => asset.label)).toContain('Quota fallback');
    const stored = await getAsset(listed[0]!.id);
    expect(stored?.label).toBe('Quota fallback');

    openDbSpy.mockRestore();
  });

  it('rejects malformed imports without writing anything', async () => {
    await expect(
      importLibrary(new File(['{"version":1,"signatures":[{"id":1}]}'], 'bad.json', { type: 'application/json' }))
    ).rejects.toThrow("This isn't a SignLite library file.");

    expect(await listAssets()).toEqual([]);
  });
});

function pngBytes(width: number, height: number, fillerBytes = 0, pixelValue = 0): Uint8Array {
  const crc32 = (bytes: Uint8Array) => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    new DataView(out.buffer).setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    new DataView(out.buffer).setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width); view.setUint32(4, height); ihdr[8] = 8; ihdr[9] = 6;
  const rows = new Uint8Array(height * (1 + width * 4));
  rows.fill(pixelValue);
  const idat = chunk('IDAT', deflateSync(rows));
  const extra = fillerBytes > 0 ? chunk('tEXt', new Uint8Array(fillerBytes)) : new Uint8Array();
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), idat, extra, chunk('IEND', new Uint8Array())];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0; for (const part of parts) { png.set(part, offset); offset += part.length; }
  return png;
}

function pngOfSize(totalBytes: number): Uint8Array {
  const base = pngBytes(100, 50);
  return pngBytes(100, 50, totalBytes - base.length - 12);
}

function base64Of(bytes: Uint8Array): string {
  // Chunk on a multiple of 3 so only the final chunk carries padding; encoding
  // each chunk independently would inject interior '=' and corrupt the string.
  const CHUNK = 16383;
  let out = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += btoa(String.fromCharCode(...bytes.subarray(i, i + CHUNK)));
  }
  return out;
}

function envelopeAsset(overrides: Record<string, unknown> = {}) {
  return {
    id: 'asset-1', kind: 'signature', source: 'drawn', label: 'A',
    pngBytes: base64Of(pngBytes(100, 50)),
    width: 100, height: 50, createdAt: 1, lastUsedAt: 1,
    ...overrides
  };
}

function importEnvelope(signatures: unknown[], fileSize?: number) {
  const file = new File([JSON.stringify({ version: 1, signatures })], 'lib.json', { type: 'application/json' });
  if (fileSize !== undefined) Object.defineProperty(file, 'size', { value: fileSize });
  return importLibrary(file);
}

describe('import envelope validation', () => {
  it('round-trips presets through a version 2 envelope and imports them', async () => {
    for (const preset of await listPresets()) await deletePreset(preset.id);
    const saved = await savePreset('Renewal Pack', PRESET_PLACEMENTS, SNAPSHOTS);
    const blob = await exportLibrary();
    const envelope = JSON.parse(await readBlobText(blob));
    expect(envelope.version).toBe(2);
    expect(envelope.placementPresets).toHaveLength(1);

    await deletePreset(saved.id);
    expect(await listPresets()).toEqual([]);

    const result = await importLibrary(new File([await readBlobText(blob)], 'library-v2.json', { type: 'application/json' }));
    expect(result.addedPresets).toBe(1);
    const restored = await listPresets();
    expect(restored).toHaveLength(1);
    expect(restored[0]?.name).toBe('Renewal Pack');
    expect(restored[0]?.placements[0]?.anchor).toBe('last');
    expect(Object.keys(restored[0]?.snapshots ?? {})).toContain('snap-1');
  });

  it('imports a version 1 envelope cleanly without touching presets', async () => {
    for (const preset of await listPresets()) await deletePreset(preset.id);
    const asset = {
      id: 'v1-asset', kind: 'signature', source: 'drawn',
      pngBytes: btoa(String.fromCharCode(...new Uint8Array(PNG_1x1))),
      width: 1, height: 1, label: 'Old', createdAt: 1, lastUsedAt: 1
    };
    const saved = await savePreset('Keep me', PRESET_PLACEMENTS, SNAPSHOTS);

    const result = await importLibrary(new File([JSON.stringify({ version: 1, signatures: [asset] })], 'v1.json', { type: 'application/json' }));
    expect(result.addedPresets ?? 0).toBe(0);
    expect((await listPresets()).map((preset) => preset.id)).toEqual([saved.id]);
    expect(await getAsset('v1-asset')).not.toBeNull();
  });

  it('rejects a version 2 envelope with malformed presets without writing anything', async () => {
    for (const preset of await listPresets()) await deletePreset(preset.id);
    const asset = {
      id: 'clean-asset', kind: 'signature', source: 'drawn',
      pngBytes: btoa(String.fromCharCode(...new Uint8Array(PNG_1x1))),
      width: 1, height: 1, label: 'Clean', createdAt: 1, lastUsedAt: 1
    };
    const badEnvelope = {
      version: 2,
      signatures: [asset],
      placementPresets: [{ id: '', name: '', createdAt: 'nope', placements: 'many', snapshots: {} }]
    };
    await expect(
      importLibrary(new File([JSON.stringify(badEnvelope)], 'bad-v2.json', { type: 'application/json' }))
    ).rejects.toThrow();
    expect(await getAsset('clean-asset')).toBeNull();
  });

  beforeEach(async () => {
    await clearLibrary();
  });

  it('rejects a file above the JSON byte limit before parsing it', async () => {
    await expect(importEnvelope([envelopeAsset()], 64 * 1024 * 1024 + 1)).rejects.toThrow('too large');
    expect(await listAssets()).toEqual([]);
  });

  it('rejects more than 1,000 assets', async () => {
    const signatures = Array.from({ length: 1001 }, (_, i) => envelopeAsset({ id: `id-${i}` }));
    await expect(importEnvelope(signatures)).rejects.toThrow('too many');
    expect(await listAssets()).toEqual([]);
  });

  it('rejects an imported PNG above the 10 MiB asset limit', async () => {
    // Building a 10 MiB payload and its ~14 MiB base64 form in jsdom costs
    // seconds of real work; the default 5 s budget is not evidence of a hang.
    await expect(importEnvelope([envelopeAsset({ pngBytes: base64Of(pngOfSize(10 * 1024 * 1024 + 1)) })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  }, 60_000);

  it('accepts an imported PNG of exactly the asset byte limit', async () => {
    // The ceiling is checked from the base64 length before decoding. An exact-fit
    // payload must survive that check, trailing padding included.
    await expect(importEnvelope([envelopeAsset({ pngBytes: base64Of(pngOfSize(10 * 1024 * 1024)) })])).resolves.toMatchObject({ added: 1 });
    expect(await listAssets()).toHaveLength(1);
  }, 60_000);

  it('rejects invalid and truncated base64', async () => {
    await expect(importEnvelope([envelopeAsset({ pngBytes: 'not/base64!!!' })])).rejects.toThrow("isn't a SignLite");
    const truncated = base64Of(pngBytes(100, 50)).slice(0, -2);
    await expect(importEnvelope([envelopeAsset({ pngBytes: truncated })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects a PNG whose image data was truncated but whose header still parses', async () => {
    // Slicing whole base64 quanta keeps the string valid base64, so the only
    // remaining signal that the payload is broken is the missing IEND trailer.
    const truncated = base64Of(pngBytes(100, 50, 64)).slice(0, -24);
    expect(truncated.length % 4).toBe(0);
    await expect(importEnvelope([envelopeAsset({ pngBytes: truncated })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects zero and negative dimensions', async () => {
    await expect(importEnvelope([envelopeAsset({ width: 0 })])).rejects.toThrow("isn't a SignLite");
    await expect(importEnvelope([envelopeAsset({ height: -5 })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects dimensions beyond the processing caps', async () => {
    await expect(importEnvelope([envelopeAsset({ width: 4097, height: 50 })])).rejects.toThrow("isn't a SignLite");
    await expect(importEnvelope([envelopeAsset({ width: 4096, height: 4096 })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects decoded bytes that are not PNG and metadata that disagrees with the IHDR', async () => {
    const notPng = new Uint8Array(64).fill(7);
    await expect(importEnvelope([envelopeAsset({ pngBytes: base64Of(notPng) })])).rejects.toThrow("isn't a SignLite");
    await expect(importEnvelope([envelopeAsset({ pngBytes: base64Of(pngBytes(200, 50)) })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects a PNG-shaped payload without IDAT data', async () => {
    const headerOnly = pngBytes(100, 50).subarray(0, 33);
    const iend = new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
    const malformed = new Uint8Array(headerOnly.length + iend.length);
    malformed.set(headerOnly);
    malformed.set(iend, headerOnly.length);
    await expect(importEnvelope([envelopeAsset({ pngBytes: base64Of(malformed) })])).rejects.toThrow("isn't a SignLite");
    expect(await listAssets()).toEqual([]);
  });

  it('rejects conflicting duplicate IDs inside one file and writes nothing', async () => {
    const first = envelopeAsset();
    const conflicting = envelopeAsset({ label: 'Different', width: 120, pngBytes: base64Of(pngBytes(120, 50)) });
    await expect(importEnvelope([first, conflicting])).rejects.toThrow('same ID');
    expect(await listAssets()).toEqual([]);
  });

  it('counts identical duplicates as skipped and imports existing IDs as skipped', async () => {
    const asset = envelopeAsset();
    const result = await importEnvelope([asset, { ...asset }]);
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);

    const again = await importEnvelope([asset]);
    expect(again.added).toBe(0);
    expect(again.skipped).toBe(1);
    expect((await listAssets()).length).toBe(1);
  });

  it('keeps every previous record unchanged when an import fails midway', async () => {
    await importEnvelope([envelopeAsset({ id: 'kept-1' })]);
    const before = await listAssets();
    await expect(
      importEnvelope([envelopeAsset({ id: 'kept-2' }), envelopeAsset({ id: 'bad-1', width: 0 })])
    ).rejects.toThrow("isn't a SignLite");
    const after = await listAssets();
    expect(after.map((asset) => asset.id)).toEqual(before.map((asset) => asset.id));
  });

  it('rejects stored same-size byte differences and leaves the existing record unchanged', async () => {
    const original = envelopeAsset({ id: 'same-size' });
    await importEnvelope([original]);
    const changed = pngBytes(100, 50, 0, 1);
    await expect(importEnvelope([envelopeAsset({ id: 'same-size', pngBytes: base64Of(changed) })])).rejects.toThrow('same ID');
    expect(new Uint8Array((await getAsset('same-size'))!.pngBytes)).toEqual(base64ToBytes(original.pngBytes));
  });

  it('serializes conflicting concurrent imports and increments additions only once', async () => {
    await (await schema.openSignliteDb()).clear('prefs');
    const first = envelopeAsset({ id: 'concurrent', label: 'first' });
    const second = envelopeAsset({ id: 'concurrent', label: 'second' });
    const results = await Promise.allSettled([importEnvelope([first]), importEnvelope([second])]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected?.status === 'rejected' && rejected.reason.message).toContain('same ID');
    const assets = await listAssets();
    expect(assets).toHaveLength(1);
    expect(['first', 'second']).toContain(assets[0]!.label);
    expect((await (await schema.openSignliteDb()).get('prefs', 'prefs'))?.assetsAddedSinceExport).toBe(1);
  });
});

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

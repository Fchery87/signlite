import {
  addDocuments,
  addSignaturePlacement,
  applySignatureToDocuments,
  previewSavedSignatureApply,
  addTextPlacement,
  copyPlacement,
  duplicatePlacement,
  emptyHistory,
  pastePlacement,
  previewApplyToAll,
  confirmApplyToAll,
  previewApplyPreset,
  confirmApplyPreset,
  stampPlacementOnEveryPage,
  removeDocument,
  removePlacement,
  redo,
  reorderDocuments,
  replaceSession,
  undo,
  updatePlacement
} from '../../src/lib/workSessionEditor';
import type { WorkSession, SessionDocument } from '../../src/db/schema';
import { STRINGS } from '../../src/lib/strings';

const ASSET = {
  kind: 'signature' as const,
  pngBytes: new Uint8Array([10, 20, 30]).buffer,
  width: 200,
  height: 80
};

function makeDoc(docId: string, pageCount = 1): SessionDocument {
  return {
    docId,
    fileName: `${docId}.pdf`,
    pdfBytes: new ArrayBuffer(0),
    pageCount,
    pageSizes: Array.from({ length: pageCount }, () => ({ w: 612, h: 792 })),
    placements: [],
    status: 'pending'
  };
}

function makeSession(documents: SessionDocument[]): WorkSession {
  return {
    id: 'test-session',
    createdAt: 1,
    updatedAt: 1,
    documents,
    templatePlacements: [],
    signatureSnapshots: {}
  };
}

const PLACEMENT_INPUT = {
  id: 'placement-1',
  pageIndex: 0,
  x: 0.1,
  y: 0.1,
  w: 0.2,
  h: 0.1
};

describe('WorkSessionEditor.applySignatureToDocuments', () => {
  it('places one shared signature snapshot on every eligible selected document', async () => {
    const existing: SessionDocument = {
      ...makeDoc('doc-existing'),
      placements: [{
        id: 'existing',
        type: 'signature',
        snapshotId: 'snapshot-existing',
        pageIndex: 0,
        x: 0.1,
        y: 0.1,
        w: 0.2,
        h: 0.1
      }],
      status: 'placed'
    };
    const review: SessionDocument = { ...makeDoc('doc-review'), needsReviewReason: STRINGS.batch.needsReviewAspect };
    const session = makeSession([makeDoc('doc-1'), makeDoc('doc-2'), existing, review]);

    const result = await applySignatureToDocuments(session, emptyHistory(), {
      asset: ASSET,
      docIds: ['doc-1', 'doc-2', 'doc-existing', 'doc-review', 'missing']
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.appliedDocIds).toEqual(['doc-1', 'doc-2']);
    expect(result.skipped).toEqual([
      { docId: 'doc-existing', reason: 'existing-signature' },
      { docId: 'doc-review', reason: 'needs-review' },
      { docId: 'missing', reason: 'missing-document' }
    ]);
    expect(result.history.past).toHaveLength(1);

    const snapshotIds = result.session.documents
      .filter((doc) => doc.docId === 'doc-1' || doc.docId === 'doc-2')
      .map((doc) => doc.placements[0]);
    expect(snapshotIds).toHaveLength(2);
    for (const placement of snapshotIds) {
      expect(placement?.type).toBe('signature');
      expect(placement?.pageIndex).toBe(0);
      expect(placement?.snapshotId).toBeTruthy();
      expect(placement && placement.x + placement.w).toBeLessThanOrEqual(1.01);
      expect(placement && placement.y + placement.h).toBeLessThanOrEqual(1.01);
    }
    expect(snapshotIds[0]?.snapshotId).toBe(snapshotIds[1]?.snapshotId);
    expect(Object.keys(result.session.signatureSnapshots ?? {})).toEqual([snapshotIds[0]?.snapshotId]);
    expect(result.session.documents.find((doc) => doc.docId === 'doc-1')?.status).toBe('placed');
    expect(result.session.documents.find((doc) => doc.docId === 'doc-review')?.placements).toHaveLength(0);
  });

  it('refuses a selection with no document that can take a signature', async () => {
    const existing: SessionDocument = {
      ...makeDoc('doc-existing'),
      placements: [{
        id: 'existing',
        type: 'signature',
        snapshotId: 'snapshot-existing',
        pageIndex: 0,
        x: 0.1,
        y: 0.1,
        w: 0.2,
        h: 0.1
      }]
    };
    const result = await applySignatureToDocuments(makeSession([existing]), emptyHistory(), {
      asset: ASSET,
      docIds: ['doc-existing', 'missing']
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('nothing-to-apply');
  });

  it('replaces same-kind placements and includes review documents when confirmed', async () => {
    const existing: SessionDocument = {
      ...makeDoc('doc-existing'),
      placements: [{
        id: 'old-signature',
        type: 'signature',
        snapshotId: 'snapshot-old',
        pageIndex: 0,
        x: 0.1,
        y: 0.1,
        w: 0.2,
        h: 0.1
      }],
      status: 'signed'
    };
    const initialsOnly: SessionDocument = {
      ...makeDoc('doc-initials'),
      placements: [{
        id: 'initials',
        type: 'initials',
        snapshotId: 'snapshot-initials',
        pageIndex: 0,
        x: 0.1,
        y: 0.1,
        w: 0.1,
        h: 0.06
      }]
    };
    const review: SessionDocument = {
      ...makeDoc('doc-review'),
      status: 'needs-review',
      needsReviewReason: STRINGS.batch.needsReviewAspect
    };
    const documents = [existing, initialsOnly, review];
    const preview = previewSavedSignatureApply(documents, documents.map((document) => document.docId), 'signature', {
      replaceExisting: true,
      includeNeedsReview: true
    });
    expect(preview.skipped).toEqual([]);
    expect(preview.targets.map((target) => ({
      docId: target.docId,
      replacesExisting: target.replacesExisting,
      endsSignedState: target.endsSignedState,
      needsReview: target.needsReview
    }))).toEqual([
      { docId: 'doc-existing', replacesExisting: true, endsSignedState: true, needsReview: false },
      { docId: 'doc-initials', replacesExisting: false, endsSignedState: false, needsReview: false },
      { docId: 'doc-review', replacesExisting: false, endsSignedState: false, needsReview: true }
    ]);

    const result = await applySignatureToDocuments(makeSession(documents), emptyHistory(), {
      asset: ASSET,
      docIds: documents.map((document) => document.docId),
      options: { replaceExisting: true, includeNeedsReview: true }
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.appliedDocIds).toEqual(['doc-existing', 'doc-initials', 'doc-review']);
    expect(result.skipped).toEqual([]);
    const applied = result.session.documents;
    expect(applied[0]?.placements).toHaveLength(1);
    expect(applied[0]?.placements[0]?.id).not.toBe('old-signature');
    expect(applied[0]?.status).toBe('placed');
    expect(applied[1]?.placements.map((placement) => placement.type)).toEqual(['initials', 'signature']);
    expect(applied[2]?.placements).toHaveLength(1);
    expect(applied[2]?.status).toBe('needs-review');
    expect(applied[2]?.needsReviewReason).toBe(STRINGS.batch.needsReviewAspect);
  });
});

describe('WorkSessionEditor.addSignaturePlacement', () => {
  it('produces a placement with snapshot, one history entry, and selection', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const history = emptyHistory();

    const result = await addSignaturePlacement(session, history, {
      docId: 'doc-1', asset: ASSET, placement: PLACEMENT_INPUT
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.placement.snapshotId).toBeTruthy();
    expect(result.placement.type).toBe('signature');

    const doc = result.session.documents.find((d) => d.docId === 'doc-1');
    expect(doc?.placements).toHaveLength(1);
    expect(doc?.status).toBe('placed');

    expect(result.history.past).toHaveLength(1);
    expect(result.session.signatureSnapshots?.[result.placement.snapshotId!]).toBeDefined();

    // Template placements synced from first document
    expect(result.session.templatePlacements).toHaveLength(1);
    expect(result.session.templatePlacements[0]?.snapshotId).toBeTruthy();
  });

  it('reuses an existing snapshot for identical assets', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const history = emptyHistory();

    const first = await addSignaturePlacement(session, history, {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, id: 'p1' }
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = await addSignaturePlacement(first.session, first.history, {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, id: 'p2' }
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    expect(second.placement.snapshotId).toBe(first.placement.snapshotId);
    expect(Object.keys(second.session.signatureSnapshots ?? {})).toHaveLength(1);
  });

  it('rejects when the document does not exist', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const history = emptyHistory();

    const result = await addSignaturePlacement(session, history, {
      docId: 'nonexistent', asset: ASSET, placement: PLACEMENT_INPUT
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('document-not-found');
  });

  it('rejects when the page index is out of range', async () => {
    const session = makeSession([makeDoc('doc-1', 2)]);
    const history = emptyHistory();

    const result = await addSignaturePlacement(session, history, {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, pageIndex: 5 }
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('page-not-found');
  });

  it('rejects invalid geometry (negative x)', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const result = await addSignaturePlacement(session, emptyHistory(), {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, x: -0.1 }
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('invalid-geometry');
  });

  it('rejects invalid geometry (zero width)', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const result = await addSignaturePlacement(session, emptyHistory(), {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, w: 0 }
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('invalid-geometry');
  });

  it('rejects unsupported asset dimensions', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const result = await addSignaturePlacement(session, emptyHistory(), {
      docId: 'doc-1',
      asset: { ...ASSET, width: 0, height: 0 },
      placement: PLACEMENT_INPUT
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('unsupported-dimensions');
  });

  it('changes no state on rejection (history, session, snapshots all unchanged)', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    const history = emptyHistory();
    const originalSnapshotCount = Object.keys(session.signatureSnapshots ?? {}).length;

    const result = await addSignaturePlacement(session, history, {
      docId: 'nonexistent', asset: ASSET, placement: PLACEMENT_INPUT
    });

    expect(result.ok).toBe(false);
    expect(history.past).toHaveLength(0);
    expect(session.documents[0]?.placements).toHaveLength(0);
    expect(Object.keys(session.signatureSnapshots ?? {})).toHaveLength(originalSnapshotCount);
  });

  it('records one meaningful undo action per creation', async () => {
    const session = makeSession([makeDoc('doc-1')]);
    let history = emptyHistory();

    const r1 = await addSignaturePlacement(session, history, {
      docId: 'doc-1', asset: ASSET, placement: { ...PLACEMENT_INPUT, id: 'p1' }
    });
    if (!r1.ok) throw new Error('expected success');
    history = r1.history;

    const r2 = await addSignaturePlacement(r1.session, history, {
      docId: 'doc-1',
      asset: { ...ASSET, pngBytes: new Uint8Array([99]).buffer },
      placement: { ...PLACEMENT_INPUT, id: 'p2' }
    });
    if (!r2.ok) throw new Error('expected success');

    expect(r2.history.past).toHaveLength(2);
    // Each entry captures the state BEFORE the mutation
    expect(r2.history.past[0]?.documents[0]?.placements).toHaveLength(0);
    expect(r2.history.past[1]?.documents[0]?.placements).toHaveLength(1);
  });

  it('adds only validated text/date Placements', () => {
    const session = makeSession([makeDoc('doc-1')]);
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };

    const added = addTextPlacement(session, emptyHistory(), { docId: 'doc-1', placement: text });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.session.documents[0]?.placements[0]).toEqual(text);
    expect(added.selectedPlacementId).toBe(text.id);
    expect(added.history.past).toHaveLength(1);

    const unsupported = addTextPlacement(session, emptyHistory(), {
      docId: 'doc-1',
      placement: { ...PLACEMENT_INPUT, type: 'signature' }
    });
    expect(unsupported.ok).toBe(false);

    const invalidFont = addTextPlacement(session, emptyHistory(), {
      docId: 'doc-1',
      placement: { ...text, fontSize: 100 }
    });
    expect(invalidFont.ok).toBe(false);
  });

  it('coalesces typing into one undo action inside WorkSessionEditor', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);

    const first = updatePlacement(session, emptyHistory(), {
      docId: 'doc-1', placementId: text.id, changes: { value: 'H' }, coalesceKey: `text:${text.id}`
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = updatePlacement(first.session, first.history, {
      docId: 'doc-1', placementId: text.id, changes: { value: 'Hi' }, coalesceKey: `text:${text.id}`
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.history.past).toHaveLength(1);

    const reversed = undo(second.session, second.history);
    expect(reversed.session.documents[0]?.placements[0]?.value).toBe('');
  });

  it('keeps a long pointer gesture to one undo entry', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
      const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
      const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);
      const key = 'gesture-placement-1';

      const first = updatePlacement(session, emptyHistory(), {
        docId: 'doc-1', placementId: text.id, changes: { x: 0.2 }, coalesceKey: key, historyMode: 'gesture'
      });
      expect(first.ok).toBe(true);
      if (!first.ok) return;

      vi.advanceTimersByTime(5000);
      const second = updatePlacement(first.session, first.history, {
        docId: 'doc-1', placementId: text.id, changes: { x: 0.3 }, coalesceKey: key, historyMode: 'gesture'
      });
      expect(second.ok).toBe(true);
      if (!second.ok) return;
      expect(second.history.past).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects an invalid committed update without changing state or history', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);
    const history = emptyHistory();

    const result = updatePlacement(session, history, {
      docId: 'doc-1', placementId: text.id, changes: { x: Number.NaN }
    });
    expect(result.ok).toBe(false);
    expect(session.updatedAt).toBe(1);
    expect(session.documents[0]?.placements[0]?.x).toBe(0.1);
    expect(history.past).toHaveLength(0);
  });

  it('removes, duplicates, copies, and pastes with complete consequences', async () => {
    const seeded = await addSignaturePlacement(makeSession([makeDoc('doc-1', 2)]), emptyHistory(), {
      docId: 'doc-1', asset: ASSET, placement: PLACEMENT_INPUT
    });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) return;
    const snapshotId = seeded.placement.snapshotId;

    const duplicated = duplicatePlacement(seeded.session, emptyHistory(), 'doc-1', seeded.placement.id);
    expect(duplicated.ok).toBe(true);
    if (!duplicated.ok) return;
    const clone = duplicated.session.documents[0]?.placements[1];
    expect(clone?.id).not.toBe(seeded.placement.id);
    expect(clone?.snapshotId).toBe(snapshotId);
    expect(duplicated.selectedPlacementId).toBe(clone?.id);

    const copied = copyPlacement(seeded.session, 'doc-1', seeded.placement.id);
    const pasted = pastePlacement(seeded.session, emptyHistory(), 'doc-1', 1, copied);
    expect(pasted.ok).toBe(true);
    if (!pasted.ok) return;
    const paste = pasted.session.documents[0]?.placements[1];
    expect(paste?.id).not.toBe(seeded.placement.id);
    expect(paste?.pageIndex).toBe(1);
    expect(paste?.snapshotId).toBe(snapshotId);

    const removed = removePlacement(seeded.session, emptyHistory(), 'doc-1', seeded.placement.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.session.documents[0]?.placements).toHaveLength(0);
    expect(removed.session.documents[0]?.status).toBe('pending');
    expect(removed.selectedPlacementId).toBeNull();
    expect(removed.history.past).toHaveLength(1);
  });

  it('rejects duplicate and paste when a required snapshot is missing', () => {
    const broken = { ...PLACEMENT_INPUT, type: 'signature' as const, snapshotId: 'missing' };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [broken] }]);

    expect(duplicatePlacement(session, emptyHistory(), 'doc-1', broken.id)).toMatchObject({
      ok: false, error: { reason: 'missing-snapshot' }
    });
    expect(pastePlacement(session, emptyHistory(), 'doc-1', 0, broken)).toMatchObject({
      ok: false, error: { reason: 'missing-snapshot' }
    });
    expect(session.documents[0]?.placements).toHaveLength(1);
  });


  it('rejects duplicate Placement identities without changing state', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);

    const result = addTextPlacement(session, emptyHistory(), { docId: 'doc-1', placement: { ...text } });
    expect(result).toMatchObject({ ok: false, error: { reason: 'duplicate-placement-id' } });
    expect(session.documents[0]?.placements).toHaveLength(1);
  });

  it('preserves selection when undo has no history and repairs it when restoring state', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);

    const noOp = undo(session, emptyHistory(), text.id);
    expect(noOp.changed).toBe(false);
    expect(noOp.selectedPlacementId).toBe(text.id);

    const removed = removePlacement(session, emptyHistory(), 'doc-1', text.id);
    if (!removed.ok) throw new Error('expected removal');
    const restored = undo(removed.session, removed.history, null);
    expect(restored.changed).toBe(true);
    expect(restored.session.documents[0]?.placements[0]?.id).toBe(text.id);
  });


  it('clears redo and records a new undo point when editing after undo', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([{ ...makeDoc('doc-1'), placements: [text] }]);
    const first = updatePlacement(session, emptyHistory(), {
      docId: 'doc-1', placementId: text.id, changes: { value: 'A' }, coalesceKey: `text:${text.id}`
    });
    if (!first.ok) throw new Error('expected update');
    const duplicated = duplicatePlacement(first.session, first.history, 'doc-1', text.id);
    if (!duplicated.ok) throw new Error('expected duplicate');
    const reversed = undo(duplicated.session, duplicated.history, text.id);
    expect(reversed.history.future).toHaveLength(1);

    const branched = updatePlacement(reversed.session, reversed.history, {
      docId: 'doc-1', placementId: text.id, changes: { value: 'B' }, coalesceKey: `text:${text.id}`
    });
    expect(branched.ok).toBe(true);
    if (!branched.ok) return;
    expect(branched.history.future).toHaveLength(0);
    expect(branched.history.past).toHaveLength(2);
    expect(undo(branched.session, branched.history).session.documents[0]?.placements[0]?.value).toBe('A');
  });

  it('invalidates Signed state and clears stale errors on update and partial removal', () => {
    const first = { ...PLACEMENT_INPUT, id: 'first', type: 'text' as const, value: 'A', fontSize: 12 };
    const second = { ...PLACEMENT_INPUT, id: 'second', x: 0.4, type: 'text' as const, value: 'B', fontSize: 12 };
    const signed = makeSession([{
      ...makeDoc('doc-1'), placements: [first, second], status: 'signed', batchError: 'stale'
    }]);

    const updated = updatePlacement(signed, emptyHistory(), {
      docId: 'doc-1', placementId: first.id, changes: { value: 'Changed' }
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.session.documents[0]).toMatchObject({ status: 'placed', batchError: undefined });

    const removed = removePlacement(signed, emptyHistory(), 'doc-1', first.id, second.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.session.documents[0]).toMatchObject({ status: 'placed', batchError: undefined });
    expect(removed.selectedPlacementId).toBe(second.id);
  });

  it('rejects fractional and non-finite page indices', () => {
    const text = { ...PLACEMENT_INPUT, type: 'text' as const, value: '', fontSize: 12 };
    const session = makeSession([makeDoc('doc-1')]);
    for (const pageIndex of [0.5, Number.NaN]) {
      const result = addTextPlacement(session, emptyHistory(), {
        docId: 'doc-1', placement: { ...text, pageIndex }
      });
      expect(result).toMatchObject({ ok: false, error: { reason: 'page-not-found' } });
    }
  });


  it('reorders an exact document permutation as one undoable action', () => {
    const template = { ...PLACEMENT_INPUT, type: 'text' as const, value: 'Second', fontSize: 12 };
    const session = makeSession([makeDoc('doc-1'), { ...makeDoc('doc-2'), placements: [template] }]);
    const state = {
      session, history: emptyHistory(), selectedDocumentId: 'doc-1',
      selectedPlacementId: null, copiedPlacement: null
    };

    const reordered = reorderDocuments(state, ['doc-2', 'doc-1']);
    expect(reordered.ok).toBe(true);
    if (!reordered.ok) return;
    expect(reordered.session.documents.map((doc) => doc.docId)).toEqual(['doc-2', 'doc-1']);
    expect(reordered.session.templatePlacements[0]?.value).toBe('Second');
    expect(reordered.history.past).toHaveLength(1);

    const reversed = undo(
      reordered.session, reordered.history, reordered.selectedPlacementId, reordered.selectedDocumentId
    );
    expect(reversed.session.documents.map((doc) => doc.docId)).toEqual(['doc-1', 'doc-2']);
    expect(reversed.session.templatePlacements).toEqual([]);
    const replayed = redo(
      reversed.session, reversed.history, reversed.selectedPlacementId, reversed.selectedDocumentId
    );
    expect(replayed.session.documents.map((doc) => doc.docId)).toEqual(['doc-2', 'doc-1']);
    expect(replayed.session.templatePlacements[0]?.value).toBe('Second');
  });

  it('rejects incomplete, duplicate, and unknown document orders atomically', () => {
    const session = makeSession([makeDoc('doc-1'), makeDoc('doc-2')]);
    const state = {
      session, history: emptyHistory(), selectedDocumentId: 'doc-1',
      selectedPlacementId: null, copiedPlacement: null
    };
    for (const order of [['doc-1'], ['doc-1', 'doc-1'], ['doc-1', 'missing']]) {
      const result = reorderDocuments(state, order);
      expect(result).toMatchObject({ ok: false, error: { reason: 'invalid-document-order' } });
      expect(session.documents.map((doc) => doc.docId)).toEqual(['doc-1', 'doc-2']);
      expect(state.history.past).toHaveLength(0);
    }
  });

  it('treats membership changes as history and clipboard barriers', () => {
    const placement = { ...PLACEMENT_INPUT, type: 'text' as const, value: 'A', fontSize: 12 };
    const first = { ...makeDoc('doc-1'), placements: [placement] };
    const priorHistory = { past: [{ documents: [first], templatePlacements: [placement], at: 2 }], future: [] };
    const state = {
      session: makeSession([first]), history: priorHistory, selectedDocumentId: 'doc-1',
      selectedPlacementId: placement.id, copiedPlacement: placement
    };

    const added = addDocuments(state, [makeDoc('doc-2')]);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.history).toEqual(emptyHistory());
    expect(added.copiedPlacement).toBeNull();

    const removed = removeDocument({
      session: added.session,
      history: added.history,
      selectedDocumentId: added.selectedDocumentId,
      selectedPlacementId: added.selectedPlacementId,
      copiedPlacement: added.copiedPlacement
    }, 'doc-1');
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.session.documents.map((doc) => doc.docId)).toEqual(['doc-2']);
    expect(removed.history).toEqual(emptyHistory());
    expect(removed.selectedDocumentId).toBe('doc-2');
    expect(removed.selectedPlacementId).toBeNull();
    expect(undo(removed.session, removed.history).changed).toBe(false);
  });

  it('coherently replaces restored state and repairs the selection pair', () => {
    const stale = { ...PLACEMENT_INPUT, type: 'text' as const, value: 'stale', fontSize: 12 };
    const restoredPlacement = { ...stale, id: 'restored', value: 'fresh' };
    const restored = makeSession([{ ...makeDoc('restored-doc'), placements: [restoredPlacement] }]);
    restored.templatePlacements = [stale];
    restored.signatureSnapshots = undefined;
    const current = {
      session: makeSession([makeDoc('old-doc')]),
      history: { past: [{ documents: [makeDoc('older')], templatePlacements: [], at: 1 }], future: [] },
      selectedDocumentId: 'missing', selectedPlacementId: stale.id, copiedPlacement: stale
    };

    const result = replaceSession(current, restored);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session.templatePlacements).toEqual([restoredPlacement]);
    expect(result.session.signatureSnapshots).toEqual({});
    expect(result.selectedDocumentId).toBe('restored-doc');
    expect(result.selectedPlacementId).toBeNull();
    expect(result.history).toEqual(emptyHistory());
    expect(result.copiedPlacement).toBeNull();
  });


  it('previews Signed targets without mutation and identifies overwritten output', () => {
    const templatePlacement = { ...PLACEMENT_INPUT, type: 'text' as const, value: 'Template', fontSize: 12 };
    const signedPlacement = { ...templatePlacement, id: 'signed-old', value: 'Old' };
    const session = makeSession([
      { ...makeDoc('template'), placements: [templatePlacement], status: 'placed' },
      { ...makeDoc('signed'), placements: [signedPlacement], status: 'signed' }
    ]);

    const preview = previewApplyToAll(session, 7, session.documents[0]!.docId);
    expect(preview).toMatchObject({
      revision: 7,
      targets: [{ docId: 'signed', compatible: true, overwritesPlacements: true, endsSignedState: true }]
    });
    expect(session.documents[1]?.status).toBe('signed');
    expect(session.documents[1]?.placements[0]?.id).toBe('signed-old');
  });

  it('rejects stale apply-to-all confirmation with no state change', () => {
    const templatePlacement = { ...PLACEMENT_INPUT, type: 'text' as const, value: 'Template', fontSize: 12 };
    const session = makeSession([
      { ...makeDoc('template'), placements: [templatePlacement], status: 'placed' },
      makeDoc('target')
    ]);
    const state = {
      session, history: emptyHistory(), selectedDocumentId: 'target', selectedPlacementId: null, copiedPlacement: null
    };
    const preview = previewApplyToAll(session, 2, session.documents[0]!.docId)!;

    const result = confirmApplyToAll(state, 3, state.session.documents[0]!.docId, preview);
    expect(result).toMatchObject({ ok: false, error: { reason: 'stale-preview' } });
    expect(session.documents[1]?.placements).toEqual([]);
    expect(state.history).toEqual(emptyHistory());
  });

  it('atomically applies compatible targets while keeping incompatible Signed targets Signed and Needs Review', () => {
    const templatePlacement = {
      ...PLACEMENT_INPUT, type: 'text' as const, value: 'Template', fontSize: 12, pageIndex: 1
    };
    const compatibleOld = { ...templatePlacement, id: 'compatible-old', value: 'Old' };
    const incompatibleOld = { ...PLACEMENT_INPUT, id: 'incompatible-old', type: 'text' as const, value: 'Keep', fontSize: 12 };
    const session = makeSession([
      { ...makeDoc('template', 2), placements: [templatePlacement], status: 'placed' },
      { ...makeDoc('compatible', 2), placements: [compatibleOld], status: 'signed' },
      { ...makeDoc('incompatible', 1), placements: [incompatibleOld], status: 'signed' }
    ]);
    const state = {
      session,
      history: emptyHistory(),
      selectedDocumentId: 'compatible',
      selectedPlacementId: compatibleOld.id,
      copiedPlacement: null
    };
    const preview = previewApplyToAll(session, 4, session.documents[0]!.docId)!;

    const result = confirmApplyToAll(state, 4, state.session.documents[0]!.docId, preview);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.appliedDocIds).toEqual(['compatible']);
    expect(result.needsReviewDocIds).toEqual(['incompatible']);
    expect(result.history.past).toHaveLength(1);
    expect(result.selectedPlacementId).toBeNull();
    expect(result.session.documents[1]).toMatchObject({ status: 'placed', needsReviewReason: undefined });
    expect(result.session.documents[1]?.placements[0]?.id).not.toBe(templatePlacement.id);
    expect(result.session.documents[2]).toMatchObject({
      status: 'signed', placements: [incompatibleOld], needsReviewReason: 'Needs review — this document is missing a template page.'
    });
  });


  it('ends Signed state for every successful output-affecting Placement action only', async () => {
    const seed = { ...PLACEMENT_INPUT, id: 'seed', type: 'text' as const, value: 'Original', fontSize: 12 };
    const signed = () => makeSession([{ ...makeDoc('doc-1', 2), placements: [seed], status: 'signed' }]);
    const expectEnded = (result: ReturnType<typeof addTextPlacement>) => {
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected successful editor action');
      expect(result.session.documents[0]?.status).not.toBe('signed');
      return result;
    };

    expectEnded(addTextPlacement(signed(), emptyHistory(), {
      docId: 'doc-1', placement: { ...PLACEMENT_INPUT, id: 'text', type: 'text', value: 'Text', fontSize: 12 }
    }));
    expectEnded(addTextPlacement(signed(), emptyHistory(), {
      docId: 'doc-1', placement: { ...PLACEMENT_INPUT, id: 'date', type: 'date', value: '2026-07-11', fontSize: 12 }
    }));

    for (const kind of ['signature', 'initials'] as const) {
      const result = await addSignaturePlacement(signed(), emptyHistory(), {
        docId: 'doc-1', asset: { ...ASSET, kind }, placement: { ...PLACEMENT_INPUT, id: kind }
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected successful signature action');
      expect(result.session.documents[0]?.status).toBe('placed');
    }

    expectEnded(updatePlacement(signed(), emptyHistory(), {
      docId: 'doc-1', placementId: seed.id, changes: { value: 'Changed' }
    }));
    expectEnded(duplicatePlacement(signed(), emptyHistory(), 'doc-1', seed.id));
    expectEnded(pastePlacement(signed(), emptyHistory(), 'doc-1', 1, seed));
    const removed = expectEnded(removePlacement(signed(), emptyHistory(), 'doc-1', seed.id));
    expect(removed.session.documents[0]?.status).toBe('pending');

    const rejectedSession = signed();
    const rejectedHistory = emptyHistory();
    expect(updatePlacement(rejectedSession, rejectedHistory, {
      docId: 'doc-1', placementId: seed.id, changes: { x: Number.NaN }
    })).toMatchObject({ ok: false });
    expect(rejectedSession.documents[0]?.status).toBe('signed');
    expect(rejectedHistory).toEqual(emptyHistory());

    const copied = copyPlacement(rejectedSession, 'doc-1', seed.id);
    expect(copied).toEqual(seed);
    expect(rejectedSession.documents[0]?.status).toBe('signed');
    const selectionOnly = undo(rejectedSession, emptyHistory(), seed.id, 'doc-1');
    expect(selectionOnly.changed).toBe(false);
    expect(selectionOnly.session).toBe(rejectedSession);
    expect(selectionOnly.session.documents[0]?.status).toBe('signed');
  });

  it('rejects apply-to-all with a missing snapshot without changing any complete state', () => {
    const missingSignature = {
      ...PLACEMENT_INPUT, id: 'missing-signature', type: 'signature' as const, snapshotId: 'absent'
    };
    const clipboard = { ...PLACEMENT_INPUT, id: 'clipboard', type: 'text' as const, value: 'Copy', fontSize: 12 };
    const session = makeSession([
      { ...makeDoc('template'), placements: [missingSignature], status: 'placed' },
      { ...makeDoc('target-a'), placements: [clipboard], status: 'signed' },
      { ...makeDoc('target-b'), placements: [], status: 'pending' }
    ]);
    const history = {
      past: [{ documents: session.documents, templatePlacements: [missingSignature], at: 1 }],
      future: []
    };
    const state = {
      session, history, selectedDocumentId: 'target-a', selectedPlacementId: clipboard.id, copiedPlacement: clipboard
    };
    const preview = previewApplyToAll(session, 12, session.documents[0]!.docId);
    if (!preview) throw new Error('expected preview');

    const result = confirmApplyToAll(state, 12, state.session.documents[0]!.docId, preview);
    expect(result).toMatchObject({ ok: false, error: { reason: 'missing-snapshot' } });
    expect(state.session).toBe(session);
    expect(state.session.documents.map((document) => document.placements)).toEqual([
      [missingSignature], [clipboard], []
    ]);
    expect(state.session.documents.map((document) => document.status)).toEqual(['placed', 'signed', 'pending']);
    expect(state.session.signatureSnapshots).toEqual({});
    expect(state.history).toBe(history);
    expect(state.selectedDocumentId).toBe('target-a');
    expect(state.selectedPlacementId).toBe(clipboard.id);
    expect(state.copiedPlacement).toBe(clipboard);
  });


  it('applies from a document that is not first and leaves that source unchanged', () => {
    const sourcePlacement = {
      ...PLACEMENT_INPUT, id: 'source-placement', type: 'signature' as const, snapshotId: 'snap-1', pageIndex: 1
    };
    const earlierOld = { ...PLACEMENT_INPUT, id: 'earlier-old', type: 'text' as const, value: 'Earlier', fontSize: 12 };
    const laterOld = { ...PLACEMENT_INPUT, id: 'later-old', type: 'text' as const, value: 'Later', fontSize: 12 };
    const incompatibleOld = { ...PLACEMENT_INPUT, id: 'incompatible-old', type: 'text' as const, value: 'Keep', fontSize: 12 };
    const session = makeSession([
      { ...makeDoc('earlier', 2), placements: [earlierOld], status: 'signed' },
      { ...makeDoc('source', 2), placements: [sourcePlacement], status: 'placed' },
      { ...makeDoc('later', 2), placements: [laterOld], status: 'pending' },
      { ...makeDoc('short', 1), placements: [incompatibleOld], status: 'placed' }
    ]);
    session.signatureSnapshots = {
      'snap-1': { id: 'snap-1', kind: 'signature', pngBytes: new ArrayBuffer(1), width: 10, height: 10 }
    };
    const sourceDocument = session.documents[1]!;
    const shortBefore = session.documents[3]!.placements;
    const state = {
      session, history: emptyHistory(), selectedDocumentId: 'source',
      selectedPlacementId: sourcePlacement.id, copiedPlacement: null
    };
    const preview = previewApplyToAll(session, 9, 'source');
    expect(preview?.templateDocumentId).toBe('source');
    expect(preview?.targets.map((target) => target.docId)).toEqual(['earlier', 'later', 'short']);
    if (!preview) throw new Error('expected preview');

    const result = confirmApplyToAll(state, 9, 'source', preview);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session.documents[1]).toBe(sourceDocument);
    expect(result.appliedDocIds).toEqual(['earlier', 'later']);
    expect(result.needsReviewDocIds).toEqual(['short']);
    for (const docId of ['earlier', 'later']) {
      const target = result.session.documents.find((document) => document.docId === docId)!;
      expect(target.status).toBe('placed');
      expect(target.batchError).toBeUndefined();
      expect(target.needsReviewReason).toBeUndefined();
      expect(target.placements).toHaveLength(1);
      expect(target.placements[0]?.id).not.toBe(sourcePlacement.id);
      expect(target.placements[0]?.snapshotId).toBe('snap-1');
      expect(target.placements[0]?.pageIndex).toBe(1);
    }
    const short = result.session.documents.find((document) => document.docId === 'short')!;
    expect(short.placements).toBe(shortBefore);
    expect(short.status).toBe('placed');
    expect(short.needsReviewReason).toBe(STRINGS.batch.needsReviewMissingPage);
    expect(result.history.past).toHaveLength(1);
  });


  it('stamps a signature onto the other pages in one undoable history entry', () => {
    const signature = {
      ...PLACEMENT_INPUT, id: 'sig', type: 'signature' as const, snapshotId: 'snap-1'
    };
    const session = makeSession([{ ...makeDoc('doc-1', 3), placements: [signature], status: 'placed' }]);
    session.signatureSnapshots = {
      'snap-1': { id: 'snap-1', kind: 'signature', pngBytes: new ArrayBuffer(1), width: 10, height: 10 }
    };
    const stamped = stampPlacementOnEveryPage(session, emptyHistory(), 'doc-1', 'sig');
    expect(stamped.ok).toBe(true);
    if (!stamped.ok) return;
    expect(stamped.added).toBe(2);
    expect(stamped.history.past).toHaveLength(1);
    expect(stamped.selectedPlacementId).toBe('sig');
    const placements = stamped.session.documents[0]!.placements;
    expect(placements.map((placement) => placement.pageIndex)).toEqual([0, 1, 2]);
    expect(placements[1]?.id).not.toBe('sig');
    expect(placements[2]?.id).not.toBe('sig');
    expect(placements[1]?.snapshotId).toBe('snap-1');
    expect(placements[2]?.snapshotId).toBe('snap-1');
    expect(placements[1]).toMatchObject({ x: 0.1, y: 0.1, w: 0.2, h: 0.1 });

    const undone = undo(stamped.session, stamped.history, stamped.selectedPlacementId, 'doc-1');
    expect(undone.session.documents[0]?.placements).toEqual([signature]);
    expect(undone.history.past).toHaveLength(0);

    const again = stampPlacementOnEveryPage(stamped.session, stamped.history, 'doc-1', 'sig');
    expect(again).toMatchObject({ ok: true, added: 0 });
    if (!again.ok) return;
    expect(again.history).toBe(stamped.history);
    expect(again.session).toBe(stamped.session);
  });

  it('refuses to stamp a signature whose snapshot is missing', () => {
    const signature = {
      ...PLACEMENT_INPUT, id: 'sig', type: 'signature' as const, snapshotId: 'absent'
    };
    const session = makeSession([{ ...makeDoc('doc-1', 3), placements: [signature], status: 'placed' }]);
    const history = emptyHistory();
    const result = stampPlacementOnEveryPage(session, history, 'doc-1', 'sig');
    expect(result).toMatchObject({ ok: false, error: { reason: 'missing-snapshot' } });
    expect(session.documents[0]?.placements).toEqual([signature]);
    expect(history).toEqual(emptyHistory());
  });

  it('undoes and redoes Signed and orthogonal Needs Review apply consequences', () => {
    const template = {
      ...PLACEMENT_INPUT, id: 'template-placement', type: 'text' as const, value: 'Template', fontSize: 12, pageIndex: 1
    };
    const compatibleOld = { ...template, id: 'compatible-old', value: 'Old' };
    const incompatibleOld = { ...PLACEMENT_INPUT, id: 'incompatible-old', type: 'text' as const, value: 'Keep', fontSize: 12 };
    const session = makeSession([
      { ...makeDoc('template', 2), placements: [template], status: 'placed' },
      { ...makeDoc('compatible', 2), placements: [compatibleOld], status: 'signed' },
      { ...makeDoc('incompatible', 1), placements: [incompatibleOld], status: 'signed' }
    ]);
    const preview = previewApplyToAll(session, 5, session.documents[0]!.docId);
    if (!preview) throw new Error('expected preview');
    const applied = confirmApplyToAll({
      session, history: emptyHistory(), selectedDocumentId: 'compatible',
      selectedPlacementId: compatibleOld.id, copiedPlacement: null
    }, 5, session.documents[0]!.docId, preview);
    if (!applied.ok) throw new Error('expected apply');

    const reversed = undo(
      applied.session, applied.history, applied.selectedPlacementId, applied.selectedDocumentId
    );
    expect(reversed.session.documents[1]?.status).toBe('signed');
    expect(reversed.session.documents[1]?.needsReviewReason).toBeUndefined();
    expect(reversed.session.documents[1]?.placements[0]?.id).toBe('compatible-old');
    expect(reversed.session.documents[2]?.status).toBe('signed');
    expect(reversed.session.documents[2]?.needsReviewReason).toBeUndefined();
    expect(reversed.session.documents[2]?.placements[0]?.id).toBe('incompatible-old');

    const replayed = redo(
      reversed.session, reversed.history, reversed.selectedPlacementId, reversed.selectedDocumentId
    );
    expect(replayed.session.documents[1]?.status).toBe('placed');
    expect(replayed.session.documents[1]?.needsReviewReason).toBeUndefined();
    expect(replayed.session.documents[1]?.placements[0]?.id).not.toBe('compatible-old');
    expect(replayed.session.documents[2]).toMatchObject({
      status: 'signed', needsReviewReason: STRINGS.batch.needsReviewMissingPage
    });
    expect(replayed.session.documents[2]?.placements[0]?.id).toBe('incompatible-old');
  });

});

// ─── Last-page anchoring (ticket 06, AC-6.2/6.3) ────────────────────────────

describe('apply-to-all last-page anchoring', () => {
  function templateWithFinalPagePlacements(): WorkSession {
    const doc = makeDoc('tpl', 2);
    doc.placements = [
      { id: 'sig', type: 'signature', snapshotId: 'tpl-snap', pageIndex: 1, x: 0.1, y: 0.1, w: 0.3, h: 0.1 },
      { id: 'date', type: 'date', pageIndex: 0, x: 0.1, y: 0.5, w: 0.25, h: 0.06, value: 'yyyy-MM-dd', anchor: 'last' }
    ];
    const session = makeSession([doc, makeDoc('target5', 5)]);
    session.signatureSnapshots = { 'tpl-snap': { id: 'tpl-snap', kind: 'signature', pngBytes: new Uint8Array([1]).buffer, width: 200, height: 80 } };
    return session;
  }

  it('maps final-page and last-anchored placements to each target final page without review', () => {
    const session = templateWithFinalPagePlacements();
    const preview = previewApplyToAll(session, session.updatedAt, 'tpl', 'last');
    expect(preview).not.toBeNull();
    const target = preview!.targets[0]!;
    expect(target.compatible).toBe(true);
    expect(target.mappedLastPage).toBe(4);

    const state = {
      session, history: emptyHistory(), selectedDocumentId: null,
      selectedPlacementId: null, copiedPlacement: null
    };
    const result = confirmApplyToAll(state, session.updatedAt, 'tpl', preview!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const applied = result.session.documents.find((doc) => doc.docId === 'target5')!;
    const sig = applied.placements.find((placement) => placement.type === 'signature')!;
    const date = applied.placements.find((placement) => placement.type === 'date')!;
    // Both the source-final-page signature and the last-anchored date track
    // the 5-page target's final page (index 4) under fresh placement ids.
    expect(sig.pageIndex).toBe(4);
    expect(date.pageIndex).toBe(4);
    expect(applied.needsReviewReason).toBeUndefined();
  });

  it('flags fixed-mode overflow as needs review and skips the target safely', () => {
    const short = makeDoc('short-target', 1);
    const session = templateWithFinalPagePlacements();
    session.documents = [session.documents[0]!, makeDoc('target5', 5), short];
    const state = {
      session, history: emptyHistory(), selectedDocumentId: null,
      selectedPlacementId: null, copiedPlacement: null
    };
    const preview = previewApplyToAll(session, session.updatedAt, 'tpl', 'fixed');
    const flagged = preview!.targets.find((target) => target.docId === 'short-target')!;
    expect(flagged.compatible).toBe(false);
    expect(flagged.needsReviewReason).toBeTruthy();

    const result = confirmApplyToAll(state, session.updatedAt, 'tpl', preview!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const skipped = result.session.documents.find((doc) => doc.docId === 'short-target')!;
    expect(skipped.placements).toHaveLength(0);
    expect(skipped.needsReviewReason).toBeTruthy();
    expect(result.appliedDocIds).toContain('target5');
    expect(result.needsReviewDocIds).toContain('short-target');
  });
});

// ─── Placement Presets (ticket 06, AC-6.4) ──────────────────────────────────

describe('preset application', () => {
  const PRESET = {
    id: 'preset-1',
    name: 'Renewal Pack',
    createdAt: 1,
    placements: [
      { id: 'psig', type: 'signature' as const, snapshotId: 'preset-snap', pageIndex: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.1, anchor: 'last' as const },
      { id: 'ptext', type: 'text' as const, pageIndex: 0, x: 0.1, y: 0.4, w: 0.2, h: 0.05, value: 'Initials here' }
    ],
    snapshots: { 'preset-snap': { id: 'preset-snap', kind: 'signature' as const, pngBytes: new Uint8Array([7, 8, 9]).buffer, width: 200, height: 80 } }
  };

  function editorState(documents: SessionDocument[]) {
    return {
      session: makeSession(documents), history: emptyHistory(), selectedDocumentId: null,
      selectedPlacementId: null, copiedPlacement: null
    };
  }

  it('re-interns preset snapshots and maps last anchors onto each target final page', () => {
    const state = editorState([makeDoc('t3', 3), makeDoc('t4', 4)]);
    const preview = previewApplyPreset(state.session, state.session.updatedAt, PRESET, ['t3', 't4'], 'last');
    expect(preview).not.toBeNull();
    expect(preview!.targets.every((target) => target.compatible)).toBe(true);

    const result = confirmApplyPreset(state, state.session.updatedAt, PRESET, ['t3', 't4'], 'last', preview!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result.session.signatureSnapshots ?? {})).toContain('preset-snap');
    for (const doc of result.session.documents) {
      const sig = doc.placements.find((placement) => placement.type === 'signature')!;
      expect(sig.pageIndex).toBe(doc.pageCount - 1);
      expect(doc.status).toBe('placed');
    }
  });

  it('clamps fixed placements to shorter targets and flags overflow as needs review', () => {
    const state = editorState([makeDoc('t1', 1), makeDoc('t3', 3)]);
    const preset = {
      ...PRESET,
      placements: [
        { ...PRESET.placements[0], anchor: 'fixed' as const, pageIndex: 2 }
      ]
    };
    const preview = previewApplyPreset(state.session, state.session.updatedAt, preset, ['t1', 't3'], 'fixed');
    const flagged = preview!.targets.find((target) => target.docId === 't1')!;
    expect(flagged.compatible).toBe(false);
    const result = confirmApplyPreset(state, state.session.updatedAt, preset, ['t1', 't3'], 'fixed', preview!);
    if (!result.ok) throw new Error('expected ok');
    expect(result.session.documents.find((doc) => doc.docId === 't1')!.placements).toHaveLength(0);
    expect(result.session.documents.find((doc) => doc.docId === 't3')!.placements[0]?.pageIndex).toBe(2);
  });

  it('refuses a preset whose snapshot pool is missing the referenced image', () => {
    const state = editorState([makeDoc('t2', 2)]);
    const broken = { ...PRESET, snapshots: {} };
    const result = confirmApplyPreset(state, state.session.updatedAt, broken, ['t2'], 'last', {
      revision: state.session.updatedAt, presetId: broken.id, targets: [{ docId: 't2', fileName: 't2.pdf', compatible: true, overwritesPlacements: false, endsSignedState: false }]
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toBe('missing-snapshot');
  });
});

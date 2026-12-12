import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { PlacedElement } from '../../src/components/editor/PlacedElement';
import type { Placement } from '../../src/db/schema';
import { sessionStoreTestHarness, useSessionStore } from '../../src/stores/session';

const placement: Placement = {
  id: 'toolbar-element', type: 'text', value: 'Signer', fontSize: 12,
  pageIndex: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.1
};

function SelectedElement({ element = placement }: { element?: Placement }) {
  const selected = useSessionStore((state) => state.selectedPlacementId === element.id);
  return <PlacedElement documentId="toolbar-doc" pageSize={{ w: 200, h: 100 }} placement={element} scale={1} selected={selected} />;
}

beforeEach(() => {
  sessionStoreTestHarness.setState({
    session: {
      id: 'toolbar-session', createdAt: 1, updatedAt: 1,
      documents: [{ docId: 'toolbar-doc', fileName: 'form.pdf', pdfBytes: new ArrayBuffer(0), pageCount: 1,
        pageSizes: [{ w: 200, h: 100 }], placements: [placement], status: 'pending' }],
      templatePlacements: [], signatureSnapshots: {}
    },
    selectedDocumentId: 'toolbar-doc', selectedPlacementId: placement.id,
    history: { past: [], future: [] }, mutationLock: null, mutationLease: null
  });
});

describe('selected-element toolbar', () => {
  it.each(['text', 'date', 'signature', 'initials', 'check', 'cross'] as const)('identifies the selected %s and preserves action names', async (type) => {
    await act(async () => { render(<SelectedElement element={{ ...placement, type, value: type === 'date' ? 'MMM d, yyyy' : placement.value }} />); });
    const toolbar = within(screen.getByRole('toolbar', { name: 'Selected element' }));
    expect(toolbar.getByText(type[0]!.toUpperCase() + type.slice(1), { exact: true })).toBeVisible();
    for (const name of ['Duplicate', 'Copy', 'Delete', 'Deselect']) {
      expect(toolbar.getByRole('button', { name })).toBeEnabled();
    }
    if (type === 'text') expect(toolbar.getByRole('button', { name: 'Edit' })).toBeEnabled();
    if (type === 'date') expect(toolbar.getByRole('button', { name: 'Cycle format' })).toBeEnabled();
    if (type === 'text' || type === 'date') expect(toolbar.getByRole('spinbutton', { name: 'Size' })).toBeEnabled();
  });

  it('deselects without changing document content or history and hides selected controls', async () => {
    await act(async () => { render(<SelectedElement />); });
    const baseline = sessionStoreTestHarness.getState();
    fireEvent.click(screen.getByRole('button', { name: 'Deselect' }));
    const state = sessionStoreTestHarness.getState();
    expect(state.selectedDocumentId).toBe('toolbar-doc');
    expect(state.selectedPlacementId).toBeNull();
    expect(state.session).toBe(baseline.session);
    expect(state.history).toBe(baseline.history);
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resize se' })).not.toBeInTheDocument();
  });

  it('exposes a native effective-date input that persists the chosen ISO date', async () => {
    const datePlacement: Placement = { ...placement, type: 'date', value: 'yyyy-MM-dd', dateISO: '2026-01-15' };
    await act(async () => { render(<SelectedElement element={datePlacement} />); });
    const toolbar = within(screen.getByRole('toolbar', { name: 'Selected element' }));
    const input = toolbar.getByLabelText('Effective date') as HTMLInputElement;
    expect(input).toHaveValue('2026-01-15');

    await act(async () => { fireEvent.change(input, { target: { value: '2026-03-01' } }); });
    expect(sessionStoreTestHarness.getState().session.documents[0]?.placements[0]?.dateISO).toBe('2026-03-01');

    // Empty picker values are ignored: the previous date survives.
    await act(async () => { fireEvent.change(input, { target: { value: '' } }); });
    expect(sessionStoreTestHarness.getState().session.documents[0]?.placements[0]?.dateISO).toBe('2026-03-01');
  });

  it('scales the inline multiline editor with the viewport zoom', async () => {
    await act(async () => { render(<SelectedElement element={{ ...placement, value: 'First line' }} />); });
    const button = screen.getByRole('button', { name: 'Text' });
    await act(async () => { fireEvent.doubleClick(button); });
    const editor = screen.getByLabelText('Element text') as HTMLTextAreaElement;
    // 12pt at scale 1 renders at 12 CSS px; the tag proves multiline entry.
    expect(editor.style.fontSize).toBe('12px');
    expect(editor.tagName).toBe('TEXTAREA');
  });

  it('scales text previews proportionally with zoom', async () => {
    const { unmount } = render(<SelectedElement element={{ ...placement, value: 'Hello' }} />);
    let preview = screen.getByRole('button', { name: 'Text' }).querySelector('span');
    const atScale1 = preview?.style.fontSize;
    unmount();

    const scaled: Placement = { ...placement, value: 'Hello' };
    const { unmount: unmount2 } = render(
      <PlacedElement documentId="toolbar-doc" pageSize={{ w: 200, h: 100 }} placement={scaled} scale={1.5} selected />
    );
    preview = screen.getByRole('button', { name: 'Text' }).querySelector('span');
    const atScale15 = preview?.style.fontSize;
    unmount2();

    expect(atScale1).toBe('12px');
    expect(atScale15).toBe('18px');
  });

  it('keeps Deselect available while mutations are locked', async () => {    await act(async () => { render(<SelectedElement />); });
    act(() => { sessionStoreTestHarness.getState().acquireMutationLease('Export'); });
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Deselect' }));
    expect(sessionStoreTestHarness.getState().selectedPlacementId).toBeNull();
  });
});

describe('anchor toggle (ticket 06)', () => {
  it('toggles a placement between fixed and last anchoring on multi-page documents', async () => {
    await act(async () => {
      sessionStoreTestHarness.setState({
        session: {
          id: 'toolbar-session', createdAt: 1, updatedAt: 1,
          documents: [{ docId: 'toolbar-doc', fileName: 'lease.pdf', pdfBytes: new ArrayBuffer(0), pageCount: 5,
            pageSizes: Array.from({ length: 5 }, () => ({ w: 612, h: 792 })),
            placements: [{ id: 'date-last', type: 'date', pageIndex: 4, x: 0.1, y: 0.4, w: 0.25, h: 0.06, value: 'yyyy-MM-dd', anchor: 'last' } as Placement],
            status: 'placed' }],
          templatePlacements: [], signatureSnapshots: {}
        },
        selectedDocumentId: 'toolbar-doc', selectedPlacementId: 'date-last',
        history: { past: [], future: [] }, mutationLock: null, mutationLease: null
      });
    });
    await act(async () => { render(<SelectedElement element={{ ...placement, id: 'date-last', type: 'date', pageIndex: 4, anchor: 'last', value: 'yyyy-MM-dd' }} />); });
    const toolbar = within(screen.getByRole('toolbar', { name: 'Selected element' }));
    const toggle = toolbar.getByRole('button', { name: 'Anchor: Last page' });
    await act(async () => { fireEvent.click(toggle); });
    expect(sessionStoreTestHarness.getState().session.documents[0]?.placements[0]?.anchor).toBe('fixed');
    // The toolbar label derives from the placement: re-render with the stored anchor.
    await act(async () => { render(<SelectedElement element={{ ...placement, id: 'date-last', type: 'date', pageIndex: 4, anchor: 'fixed', value: 'yyyy-MM-dd' }} />); });
    expect(screen.getAllByRole('button', { name: 'Anchor: Page N' }).length).toBeGreaterThan(0);
  });
});

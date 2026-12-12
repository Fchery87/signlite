const { loadDocument } = vi.hoisted(() => ({
  loadDocument: vi.fn()
}));

vi.mock('../../src/pdf/render', async () => {
  const actual = await vi.importActual<typeof import('../../src/pdf/render')>('../../src/pdf/render');
  return {
    ...actual,
    loadDocument
  };
});

import { createSessionDocument } from '../../src/lib/files';
import { SignlitePdfError } from '../../src/pdf/render';

/** Every real PDFDocumentProxy can be destroyed; the double must model that so
 *  the release path is exercised rather than throwing. */
function fakeDocument(overrides: Record<string, unknown> = {}) {
  return {
    destroy: vi.fn(async () => undefined),
    ...overrides
  };
}

function makePage(width: number, height: number) {
  return {
    // Real PDF.js page/viewport shape: transform maps user space to the scale-1 viewport.
    rotate: 0,
    view: [0, 0, width, height],
    userUnit: 1,
    cleanup: vi.fn(),
    getViewport: () => ({ width, height, transform: [1, 0, 0, -1, 0, height] })
  };
}

function makePdfFile(name: string, bytes: ArrayBuffer = new Uint8Array([1, 2, 3]).buffer) {
  return {
    name,
    arrayBuffer: vi.fn().mockResolvedValue(bytes)
  } as unknown as File;
}

function bytesOf(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).slice().buffer;
}

describe('createSessionDocument', () => {
  beforeEach(() => {
    loadDocument.mockReset();
  });

  it('extracts page sizes and viewport geometry from a loaded pdf', async () => {
    const pdf = fakeDocument({
      numPages: 2,
      getPage: vi
        .fn()
        .mockResolvedValueOnce(makePage(612, 792))
        .mockResolvedValueOnce(makePage(612, 1008))
    });
    loadDocument.mockResolvedValue(pdf);

    const doc = await createSessionDocument(makePdfFile('lease.pdf'));

    expect(doc.fileName).toBe('lease.pdf');
    expect(doc.pageCount).toBe(2);
    expect(doc.pageSizes).toEqual([
      { w: 612, h: 792 },
      { w: 612, h: 1008 }
    ]);
    expect(doc.pageGeometry).toEqual([
      { width: 612, height: 792, rotation: 0, transform: [1, 0, 0, -1, 0, 792], viewBox: { x: 0, y: 0, w: 612, h: 792 }, userUnit: 1 },
      { width: 612, height: 1008, rotation: 0, transform: [1, 0, 0, -1, 0, 1008], viewBox: { x: 0, y: 0, w: 612, h: 1008 }, userUnit: 1 }
    ]);
  });

  it('preserves encrypted pdf errors', async () => {
    loadDocument.mockRejectedValue(new SignlitePdfError('encrypted'));

    await expect(createSessionDocument(makePdfFile('locked.pdf'))).rejects.toMatchObject({ code: 'encrypted' });
  });

  it('rejects zero-page pdfs as corrupt and releases the document', async () => {
    const pdf = fakeDocument({ numPages: 0, getPage: vi.fn() });
    loadDocument.mockResolvedValue(pdf);

    await expect(createSessionDocument(makePdfFile('empty.pdf'))).rejects.toMatchObject({ code: 'corrupt' });
    expect(pdf.destroy).toHaveBeenCalledTimes(1);
  });

  it('rejects files that would push the session past 500 pages and releases the document', async () => {
    const pdf = fakeDocument({ numPages: 2, getPage: vi.fn() });
    loadDocument.mockResolvedValue(pdf);

    await expect(
      createSessionDocument(makePdfFile('overflow.pdf'), {
        currentPageCount: 499,
        acceptedPageCount: 0
      })
    ).rejects.toMatchObject({ message: 'session-page-limit' });
    // The page-ceiling rejection must not retain a loaded document.
    expect(pdf.destroy).toHaveBeenCalledTimes(1);
  });

  it('records whether the source pdf already contains digital signature fields', async () => {
    const pdf = fakeDocument({
      numPages: 1,
      getPage: vi.fn().mockResolvedValue(makePage(612, 792))
    });
    loadDocument.mockResolvedValue(pdf);

    const signed = await createSessionDocument(
      makePdfFile('signed.pdf', bytesOf('%PDF-1.4 <</AcroForm<</Fields[<</FT/Sig/V 5 0 R>>]>>>>'))
    );
    expect(signed.hasExistingDigitalSignature).toBe(true);

    const plain = await createSessionDocument(
      makePdfFile('plain.pdf', bytesOf('%PDF-1.4 <</Pages<</Kids[1 0 R]>>/Count 1>>>'))
    );
    expect(plain.hasExistingDigitalSignature).toBe(false);
    expect(pdf.destroy).toHaveBeenCalledTimes(2);
  });
});

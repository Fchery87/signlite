import {
  batchZipFileName,
  dedupeFileName,
  getFileValidationError,
  inspectPdfForSignature,
  MAX_FILE_SIZE,
  MAX_SESSION_FILES,
  MAX_SESSION_PAGES,
  MAX_SESSION_BYTES,
  signedPdfFileName,
  stemFromFileName
} from '../../src/lib/files';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';

function bytesOf(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).slice().buffer;
}

/** A real PDF whose catalog carries an AcroForm with one signature field,
 *  built with pdf-lib's low-level context API (no public createSignature).
 *  Saved without object streams so the field dictionaries stay plain, the way
 *  incrementally updated signed documents look. */
async function createPdfWithSignatureField(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  const context = doc.context;
  const signatureDict = context.obj({
    Type: PDFName.of('Sig'),
    Filter: PDFName.of('Adobe.PPKLite'),
    SubFilter: PDFName.of('adbe.pkcs7.detached'),
    ByteRange: [0, 128],
    Contents: PDFString.of('placeholder-signature')
  });
  const signatureRef = context.register(signatureDict);
  const fieldDict = context.obj({
    FT: PDFName.of('Sig'),
    T: PDFString.of('Signature1'),
    V: signatureRef
  });
  const fieldRef = context.register(fieldDict);
  doc.catalog.set(PDFName.of('AcroForm'), context.obj({ Fields: [fieldRef] }));
  return await doc.save({ useObjectStreams: false });
}

describe('file helpers', () => {
  it('rejects non-pdf files', () => {
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
    expect(getFileValidationError(file, { documentCount: 0, pageCount: 0, byteCount: 0 })).toBe('pdf-only');
  });

  it('rejects files above the size limit', () => {
    const file = new File([new Uint8Array(MAX_FILE_SIZE + 1)], 'big.pdf', { type: 'application/pdf' });
    expect(getFileValidationError(file, { documentCount: 0, pageCount: 0, byteCount: 0 })).toBe('too-large');
  });

  it('rejects files beyond the session limit', () => {
    const file = new File(['a'], 'lease.pdf', { type: 'application/pdf' });
    expect(getFileValidationError(file, { documentCount: MAX_SESSION_FILES, pageCount: 0, byteCount: 0 })).toBe('session-limit');
  });

  it('exports the total page ceiling for batch sessions', () => {
    expect(MAX_SESSION_PAGES).toBe(500);
  });

  it('rejects files beyond the total byte limit', () => {
    const file = new File([new Uint8Array(10)], 'large-session.pdf', { type: 'application/pdf' });
    expect(getFileValidationError(file, { documentCount: 0, pageCount: 0, byteCount: MAX_SESSION_BYTES - 5 })).toBe('session-byte-limit');
  });

  it('extracts filename stems', () => {
    expect(stemFromFileName('lease.signed.pdf')).toBe('lease.signed');
    expect(stemFromFileName('README')).toBe('README');
  });

  it('builds signed and batch download names', () => {
    expect(signedPdfFileName('lease.pdf')).toBe('lease-signed.pdf');
    expect(batchZipFileName(new Date('2026-07-07T00:00:00Z'))).toBe('signlite-batch-2026-07-07.zip');
  });

  it('dedupes colliding signed filenames', () => {
    const usedNames = new Set<string>();
    expect(dedupeFileName('lease-signed.pdf', usedNames)).toBe('lease-signed.pdf');
    expect(dedupeFileName('lease-signed.pdf', usedNames)).toBe('lease-signed-2.pdf');
    expect(dedupeFileName('lease-signed.pdf', usedNames)).toBe('lease-signed-3.pdf');
  });

  describe('inspectPdfForSignature', () => {
    it('finds a signature field marker in raw object bytes', () => {
      expect(inspectPdfForSignature(bytesOf('<</AcroForm<</Fields[<</FT/Sig/V 5 0 R>>]>>>>/Root 1 0 R'))).toBe(true);
    });

    it('finds spaced dictionary markers in raw object bytes', () => {
      expect(inspectPdfForSignature(bytesOf('5 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite >>\nendobj'))).toBe(true);
      expect(inspectPdfForSignature(bytesOf('<</FT /Sig /V 5 0 R>>'))).toBe(true);
    });

    it('ignores lookalike names such as /SigFlags', () => {
      expect(inspectPdfForSignature(bytesOf('<</SigFlags 3/Root 1 0 R>>'))).toBe(false);
      expect(inspectPdfForSignature(bytesOf('(<FT /Sig appears inside a literal string>)'))).toBe(false);
    });

    it('returns false for a plain PDF without signature fields', async () => {
      const doc = await PDFDocument.create();
      doc.addPage([612, 792]);
      expect(inspectPdfForSignature(bytesOf(Buffer.from(await doc.save({ useObjectStreams: false })).toString('latin1')))).toBe(false);
    });

    it('finds the AcroForm signature field of a real document', async () => {
      expect(inspectPdfForSignature(bytesOf(Buffer.from(await createPdfWithSignatureField()).toString('latin1')))).toBe(true);
    });

    it('returns false without throwing for empty, truncated, or random bytes', () => {
      expect(inspectPdfForSignature(new ArrayBuffer(0))).toBe(false);
      // Cut off mid-token: the marker never completes, and the scan must not throw.
      expect(inspectPdfForSignature(bytesOf('%PDF-1.4\n5 0 obj\n<< /Type /Si'))).toBe(false);
      const random = new Uint8Array(4096);
      crypto.getRandomValues(random);
      expect(inspectPdfForSignature(random.slice().buffer)).toBe(false);
    });
  });
});

import { loadDocument, SignlitePdfError } from '../pdf/render';
import type { SessionDocument } from '../db/schema';
import { MAX_FILE_SIZE, MAX_SESSION_BYTES, MAX_SESSION_FILES, MAX_SESSION_PAGES, type SessionResourceBudget } from './sessionLimits';
import { STRINGS } from './strings';
import type { IntakeCommitOutcome } from '../stores/session';

export { batchZipFileName, dedupeFileName, signedPdfFileName, stemFromFileName } from './downloadNames';
export { MAX_FILE_SIZE, MAX_SESSION_BYTES, MAX_SESSION_FILES, MAX_SESSION_PAGES } from './sessionLimits';
export type { SessionResourceBudget } from './sessionLimits';

export function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 0);
}

export type FileValidationError = 'pdf-only' | 'too-large' | 'session-limit' | 'session-page-limit' | 'session-byte-limit' | 'encrypted' | 'corrupt';

export const REJECTION_REASONS: Record<FileValidationError, (fileName: string) => string> = {
  'pdf-only': (fileName) => `${fileName} — ${STRINGS.errors['pdf-only']}`,
  'too-large': (fileName) => STRINGS.edgeCases.fileTooLarge(fileName),
  'session-limit': (fileName) => `${fileName} — ${STRINGS.errors['session-limit']}`,
  'session-page-limit': (fileName) => `${fileName} — ${STRINGS.errors['session-page-limit']}`,
  'session-byte-limit': (fileName) => `${fileName} — ${STRINGS.errors['session-byte-limit']}`,
  encrypted: (fileName) => `${fileName} — ${STRINGS.errors.encrypted}`,
  corrupt: (fileName) => STRINGS.edgeCases.corruptFile(fileName)
};

export const COMMIT_REFUSALS: Record<Exclude<IntakeCommitOutcome, 'ok'>, string> = {
  lease: STRINGS.errors['intake-lease-refused'],
  'read-only': STRINGS.errors['intake-read-only-refused'],
  'session-changed': STRINGS.errors['intake-session-changed'],
  budget: STRINGS.errors['intake-budget-refused']
};


type CreateSessionDocumentOptions = {
  currentPageCount?: number;
  acceptedPageCount?: number;
};

class SessionPageLimitError extends Error {
  constructor() {
    super('session-page-limit');
  }
}

export function getFileValidationError(
  file: File,
  budget: SessionResourceBudget
): FileValidationError | null {
  if (file.type !== 'application/pdf') return 'pdf-only';
  if (file.size > MAX_FILE_SIZE) return 'too-large';
  if (budget.documentCount >= MAX_SESSION_FILES) return 'session-limit';
  if (budget.pageCount > MAX_SESSION_PAGES) return 'session-page-limit';
  if (budget.byteCount + file.size > MAX_SESSION_BYTES) return 'session-byte-limit';
  return null;
}

// ─── Existing digital-signature detection ────────────────────────────

const SLASH = 0x2f;
const SIG_NAME = [0x53, 0x69, 0x67]; // "Sig"
const PDF_WHITESPACE = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);

function matchesName(bytes: Uint8Array, start: number, name: string): boolean {
  for (let offset = 0; offset < name.length; offset += 1) {
    if (bytes[start + offset] !== name.charCodeAt(offset)) return false;
  }
  return true;
}

/** True when `start` sits on `/Sig` — the name itself, not a longer name such
 *  as /SigFlags that merely begins with it. */
function isSigName(bytes: Uint8Array, start: number): boolean {
  if (!matchesName(bytes, start, 'Sig')) return false;
  const next = bytes[start + SIG_NAME.length];
  return next === undefined || !((next >= 0x41 && next <= 0x5a) || (next >= 0x61 && next <= 0x7a));
}

/** True when `<name>` at `nameEnd` is followed (after optional whitespace —
 *  PDF lets `/` sit directly against the previous name) by `/Sig`. */
function followedBySigName(bytes: Uint8Array, nameEnd: number): boolean {
  let cursor = nameEnd;
  let gap = 0;
  while (cursor < bytes.length && PDF_WHITESPACE.has(bytes[cursor]) && gap < 4) {
    cursor += 1;
    gap += 1;
  }
  if (bytes[cursor] !== SLASH) return false;
  return isSigName(bytes, cursor + 1);
}

/**
 * Read-only, bounded scan for existing AcroForm digital-signature structures.
 *
 * Signature fields are spelled `/FT /Sig`, and signature dictionaries carry
 * `/Type /Sig`; both exact pairs are looked for at the byte level, so the scan
 * needs no parse and can never mutate the source bytes. Compressed object
 * streams can hide those names, so the result is a best-effort warning, never
 * a verification. Inputs are bounded by MAX_FILE_SIZE at intake validation,
 * and every failure path (including empty or truncated bytes) reads as false.
 */
export function inspectPdfForSignature(bytes: ArrayBuffer): boolean {
  try {
    const view = new Uint8Array(bytes);
    const limit = Math.min(view.length, MAX_FILE_SIZE);
    for (let index = 0; index < limit; index += 1) {
      if (view[index] !== SLASH) continue;
      if (matchesName(view, index + 1, 'FT') && followedBySigName(view, index + 3)) return true;
      if (matchesName(view, index + 1, 'Type') && followedBySigName(view, index + 5)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function createSessionDocument(file: File, options: CreateSessionDocumentOptions = {}): Promise<SessionDocument> {
  const pdfBytes = await file.arrayBuffer();
  let pdf;

  try {
    pdf = await loadDocument(pdfBytes.slice(0));
  } catch (error) {
    if (error instanceof SignlitePdfError) {
      throw error;
    }
    throw new SignlitePdfError('corrupt');
  }

  // This document exists only to count pages and read geometry. Every exit
  // below must release it, including the page-ceiling rejection, or repeated
  // intake grows retained worker and document state for the life of the tab.
  try {
    if (pdf.numPages < 1) {
      throw new SignlitePdfError('corrupt');
    }

    const currentPageCount = options.currentPageCount ?? 0;
    const acceptedPageCount = options.acceptedPageCount ?? 0;
    if (currentPageCount + acceptedPageCount + pdf.numPages > MAX_SESSION_PAGES) {
      throw new SessionPageLimitError();
    }

    const pages = await Promise.all(
      Array.from({ length: pdf.numPages }, async (_, index) => {
        const page = await pdf.getPage(index + 1);
        try {
          const viewport = page.getViewport({ scale: 1 });
          // The scale-1 viewport is the preview's coordinate system; its transform
          // (UserUnit included) is what the exporter inverts.
          const [a, b, c, d, e, f] = viewport.transform;
          return {
            size: { w: viewport.width, h: viewport.height },
            geometry: {
              width: viewport.width,
              height: viewport.height,
              rotation: page.rotate,
              transform: [a, b, c, d, e, f] as [number, number, number, number, number, number],
              viewBox: { x: page.view[0], y: page.view[1], w: page.view[2] - page.view[0], h: page.view[3] - page.view[1] },
              userUnit: page.userUnit ?? 1
            }
          };
        } finally {
          page.cleanup();
        }
      })
    );
    const pageSizes = pages.map((page) => page.size);
    const pageGeometry = pages.map((page) => page.geometry);

    return {
      docId: crypto.randomUUID(),
      fileName: file.name,
      pdfBytes,
      pageCount: pdf.numPages,
      pageSizes,
      pageGeometry,
      // Read-only byte scan of the source; never mutates pdfBytes.
      hasExistingDigitalSignature: inspectPdfForSignature(pdfBytes),
      placements: [],
      status: 'pending'
    };
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}


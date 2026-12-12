import { format } from 'date-fns';
import { degrees, PDFDocument, rgb } from 'pdf-lib';
import type { PDFPage } from 'pdf-lib';
import type { Placement, SessionDocument, SignatureSnapshotMap } from '../db/schema';
import { getDateFormat } from '../db/signatures';
import { STRINGS } from '../lib/strings';
import { normalizedToPdf, pdfPointFromViewer, viewerRectToPdf, type PageGeometry } from './coords';
import { findUnsupportedCharacters, getEmbeddedFontBytes, layoutText, TEXT_PADDING } from './textLayout';
import { applyExportPolicy, PdfExportPolicyError } from './exportPolicy';

type FlattenOptions = {
  snapshots?: SignatureSnapshotMap;
  dateFormat?: string;
  /** One instant shared by every date in this attempt. The batch caller passes
   *  the attempt's start so a midnight crossing cannot make documents in the
   *  same batch disagree. */
  resolvedAt?: number;
};

function getPlacementText(value: string | undefined, fallback: string) {
  const text = (value ?? fallback).trim();
  return text.length > 0 ? text : null;
}

/** The text a placement will export with, including its date resolution.
 *  Both the pre-export coverage check and the flatten call use this so a
 *  placement cannot pass one and fail the other. */
export function resolvePlacementText(placement: Placement, options: FlattenOptions): string | null {
  const raw = placement.type === 'date' ? getPlacementText(placement.value, options.dateFormat ?? getDateFormat()) : getPlacementText(placement.value, '');
  if (!raw) return null;
  if (placement.type !== 'date') return raw;
  // A placement's chosen date wins; absent or invalid input falls back to the
  // attempt's shared instant so a bad date picker value cannot corrupt output.
  const chosen = placement.dateISO ? new Date(`${placement.dateISO}T00:00:00`) : null;
  const valid = chosen !== null && !Number.isNaN(chosen.getTime());
  return format(valid ? chosen! : new Date(options.resolvedAt ?? Date.now()), raw);
}

async function resolveAssetBytes(placement: Placement, options: FlattenOptions) {
  // Fail closed: a signature placement without a snapshot has no bytes to
  // draw, and silently skipping it would produce an unsigned "signed" PDF.
  if (!placement.snapshotId) {
    throw new Error(`Missing snapshot for placement ${placement.id}`);
  }
  const snapshot = options.snapshots?.[placement.snapshotId];
  if (!snapshot) {
    throw new Error(`Missing snapshot ${placement.snapshotId} for placement ${placement.id}`);
  }
  return snapshot.pngBytes;
}

/** Every placement's export text in one pass, for the pre-flight coverage
 *  check. Rejects before any document is opened for writing. */
export function placementsText(document: SessionDocument, options: FlattenOptions): string[] {
  return document.placements
    .filter((placement) => placement.type === 'text' || placement.type === 'date')
    .map((placement) => resolvePlacementText(placement, options))
    .filter((text): text is string => text !== null);
}

/** Ink color for vector stamps: Atelier Paper charcoal-iron #171614. */
const STAMP_INK = rgb(0x17 / 255, 0x16 / 255, 0x14 / 255);

/** A 24×24 SVG viewBox per stamp, stroked (not filled) so the mark reads as
 *  drawn ink rather than a solid blob at every size. */
const STAMP_PATHS: Record<'check' | 'cross', string> = {
  check: 'M 4 13 L 10 19 L 20 5',
  cross: 'M 4 4 L 20 20 M 20 4 L 4 20'
};

/** Draws check/cross stamps as crisp vector paths, mapped through the same
 *  page geometry as text and images so rotated/cropped pages stay true. */
function drawStampPath(page: PDFPage, placement: Placement, geometry: PageGeometry | undefined) {
  const kind = placement.type === 'check' || placement.type === 'cross' ? placement.type : null;
  if (!kind) return;
  const boxW = placement.w * (geometry?.width ?? page.getWidth());
  const boxH = placement.h * (geometry?.height ?? page.getHeight());
  const fit = Math.max(0.2, Math.min(boxW / 24, boxH / 24) * 0.8);
  const offsetX = (boxW - 24 * fit) / 2;
  const offsetY = (boxH - 24 * fit) / 2;
  const borderWidth = Math.min(6, Math.max(1.25, fit * 2.4));

  if (geometry) {
    const { rotation } = viewerRectToPdf(placement, geometry);
    const anchor = pdfPointFromViewer(placement.x * geometry.width + offsetX, placement.y * geometry.height + offsetY, geometry);
    page.drawSvgPath(STAMP_PATHS[kind], {
      x: anchor.x,
      y: anchor.y,
      scale: fit,
      rotate: degrees(rotation),
      borderColor: STAMP_INK,
      borderWidth
    });
    return;
  }
  const { width, height } = page.getSize();
  const rect = normalizedToPdf(placement, { w: width, h: height });
  page.drawSvgPath(STAMP_PATHS[kind], {
    x: rect.x + offsetX,
    y: rect.y + rect.h - offsetY,
    scale: fit,
    borderColor: STAMP_INK,
    borderWidth
  });
}

/** Refuses to export text the bundled font cannot draw, with a message naming
 *  the characters. Runs before any document is opened for writing so the failure
 *  is a specific pre-export message rather than a masked write failure. */
export async function assertTextExportable(document: SessionDocument, options: FlattenOptions = {}) {
  for (const text of placementsText(document, options)) {
    const unsupported = await findUnsupportedCharacters(text);
    if (unsupported.length > 0) {
      throw new Error(STRINGS.editor.unsupportedCharacters(unsupported.join(' ')));
    }
  }
}

export async function flattenDocument(document: SessionDocument, options: FlattenOptions = {}): Promise<Uint8Array> {
  try {
    const [pdf, fontBytes] = await Promise.all([PDFDocument.load(document.pdfBytes.slice(0)), getEmbeddedFontBytes()]);
    applyExportPolicy(pdf);
    pdf.registerFontkit((await import('@pdf-lib/fontkit')).default);
    // Subsetted: the font carries Greek and Cyrillic that most exports never
    // draw, and the full face would add ~480 KB to every output document.
    // Measured: subset saves a one-line document at ~5.6 KB; passing customName
    // silently disables subsetting and forces the full face back in.
    const font = await pdf.embedFont(fontBytes, { subset: true });
    const dateFormat = options.dateFormat ?? getDateFormat();
    const attemptOptions = { ...options, dateFormat };

    for (const placement of document.placements) {
      const page = pdf.getPage(placement.pageIndex);
      if (!page) continue;

      const geometry = document.pageGeometry?.[placement.pageIndex];

      if (placement.type === 'signature' || placement.type === 'initials') {
        const pngBytes = await resolveAssetBytes(placement, options);
        if (!pngBytes) continue;
        const image = await pdf.embedPng(pngBytes);
        if (geometry) {
          // The preview letterboxes the image inside the box (object-contain),
          // centering the aspect-preserving inner rect on both axes; the export
          // must center identically, not bottom-align into the box. One anchor
          // point is mapped for both coordinates — for rotated pages the
          // transform swaps axes, so x and y must come from the same point.
          const boxW = (placement.w * geometry.width) / geometry.userUnit;
          const boxH = (placement.h * geometry.height) / geometry.userUnit;
          const fit = Math.min(boxW / image.width, boxH / image.height);
          const drawW = image.width * fit;
          const drawH = image.height * fit;
          // Centering insets are computed in viewer points: the anchor is the
          // drawn rectangle's bottom edge, not the box's.
          const boxHViewer = placement.h * geometry.height;
          const drawHViewer = drawH * geometry.userUnit;
          const bottomViewer =
            (placement.y + placement.h) * geometry.height - (boxHViewer - drawHViewer) / 2;
          const anchor = pdfPointFromViewer(
            (placement.x + (placement.w - (drawW * geometry.userUnit) / geometry.width) / 2) * geometry.width,
            bottomViewer,
            geometry
          );
          const { rotation } = viewerRectToPdf(placement, geometry);
          page.drawImage(image, {
            x: anchor.x,
            y: anchor.y,
            width: drawW,
            height: drawH,
            rotate: degrees(rotation)
          });
          continue;
        }
        const { width, height } = page.getSize();
        const rect = normalizedToPdf(placement, { w: width, h: height });
        const fit = Math.min(rect.w / image.width, rect.h / image.height);
        page.drawImage(image, {
          x: rect.x + (rect.w - image.width * fit) / 2,
          y: rect.y + (rect.h - image.height * fit) / 2,
          width: image.width * fit,
          height: image.height * fit
        });
        continue;
      }

      if (placement.type === 'check' || placement.type === 'cross') {
        drawStampPath(page, placement, geometry);
        continue;
      }

      const text = resolvePlacementText(placement, attemptOptions);
      if (!text) continue;

      const fontSize = Math.max(8, placement.fontSize ?? 12);
      const usableWidth = placement.w * (geometry?.width ?? 0) - TEXT_PADDING.x * 2;
      // The preview clips at the box bottom, so the export must drop the same
      // lines rather than drawing past the placement onto the page below.
      const usableHeight = placement.h * (geometry?.height ?? 0) - TEXT_PADDING.y * 2;
      const layout = await layoutText(text, {
        fontSize,
        maxWidthPx: Math.max(usableWidth, fontSize),
        maxHeightPx: Math.max(usableHeight, fontSize)
      });

      if (geometry) {
        const { rotation } = viewerRectToPdf(placement, geometry);
        const size = fontSize / geometry.userUnit;
        // Each baseline is mapped through the page transform independently:
        // "down in viewer space" is only -y in PDF space on unrotated pages.
        layout.lines.forEach((line, index) => {
          const viewerY = placement.y * geometry.height + TEXT_PADDING.y + layout.firstBaselinePx + index * layout.lineHeightPx;
          const baseline = pdfPointFromViewer(placement.x * geometry.width + TEXT_PADDING.x, viewerY, geometry);
          page.drawText(line.text, {
            x: baseline.x,
            y: baseline.y,
            size,
            font,
            rotate: degrees(rotation),
            color: rgb(0, 0, 0)
          });
        });
        continue;
      }
      const { width, height } = page.getSize();
      const rect = normalizedToPdf(placement, { w: width, h: height });
      // No geometry means the degraded pre-R02 path: unrotated PDF points, box
      // top at rect.y + rect.h.
      layout.lines.forEach((line, index) => {
        page.drawText(line.text, {
          x: rect.x + TEXT_PADDING.x,
          y: rect.y + rect.h - TEXT_PADDING.y - layout.firstBaselinePx - index * layout.lineHeightPx,
          size: fontSize,
          font,
          color: rgb(0, 0, 0)
        });
      });
    }

    return pdf.save({ useObjectStreams: false });
  } catch (error) {
    if (error instanceof PdfExportPolicyError) throw error;
    throw new Error(STRINGS.editor.writeFailed(document.fileName));
  }
}

import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { createBatchPdf, openQueuedDocument, waitForRuntimeReady } from './helpers/fixtures';

const BATCH_SENTINEL = 'SIGNLITE BATCH OK';

/** Extracts a page's text with pdf.js. The bundled export font encodes glyph
 *  ids rather than ASCII, so assertions must read text, not stream bytes. */
async function extractPageText(pdfBytes: Uint8Array, pageIndex: number) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: pdfBytes, isEvalSupported: false, useSystemFonts: true }).promise;
  const page = await doc.getPage(pageIndex + 1);
  const content = await page.getTextContent();
  await doc.destroy();
  return content.items.map((item) => (item as { str?: string }).str ?? '').join(' ');
}

test('restores a batch session and downloads a quiet signed zip', async ({ page }) => {
  test.setTimeout(90000);
  const requests: string[] = [];
  let captureRequests = false;

  page.on('request', (request) => {
    const url = request.url();
    if (
      !captureRequests ||
      !/^https?:/i.test(url) ||
      url.includes('/assets/pdf.worker.min-') ||
      url.includes('/assets/flatten.worker-')
    ) {
      return;
    }
    requests.push(`${request.method()} ${url}`);
  });

  const fixtures = await Promise.all(
    Array.from({ length: 10 }, async (_, index) => {
      const fileName = `batch-${String(index + 1).padStart(2, '0')}.pdf`;
      const buffer = await createBatchPdf(fileName);
      return {
        name: fileName,
        mimeType: 'application/pdf',
        buffer
      };
    })
  );
  const sourceSizes = Object.fromEntries(fixtures.map((fixture) => [fixture.name, fixture.buffer.byteLength]));

  await page.goto('/');
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible();
  await waitForRuntimeReady(page);

  await page.locator('input[accept="application/pdf"]').setInputFiles(fixtures);

  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 });
  const reorder = page.getByRole('button', { name: /Reorder batch-03\.pdf/ });
  await reorder.focus();
  await page.keyboard.press('Alt+ArrowUp');
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.getByTestId('queue-row').first()).toContainText('batch-03.pdf');

  await openQueuedDocument(page, 'batch-03.pdf');
  await page.waitForTimeout(1000);
  captureRequests = true;

  await expect(page.getByRole('button', { name: 'Text', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(page.getByText('Text box added to page.')).toBeVisible();
  const placedText = page.getByTestId('placement-layer').getByRole('button', { name: 'Text', exact: true }).last();
  await placedText.click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('main textarea').last().fill(BATCH_SENTINEL);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'All documents' }).click();
  await page.getByRole('button', { name: 'More actions for batch-03.pdf' }).click();
  await page.getByRole('button', { name: 'Copy placements to all' }).click();
  await expect(page.getByRole('dialog', { name: 'Copy placements from batch-03.pdf?' })).toBeVisible();
  await page.getByRole('button', { name: 'Copy to 9 documents' }).click();
  await expect(page.getByText('Applied to 9 documents.')).toBeVisible();
  await expect(page.getByText('10 documents ready for zip download.')).toBeVisible();

  await page.waitForTimeout(700);
  captureRequests = false;
  await page.reload();
  await expect(page.getByText('Resume last session?')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();

  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('queue-row').nth(0)).toContainText('batch-03.pdf');
  await expect(page.getByTestId('queue-row').nth(1)).toContainText('batch-01.pdf');
  await expect(page.getByText('10 documents ready for zip download.')).toBeVisible();

  requests.length = 0;
  captureRequests = true;

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^signlite-batch-\d{4}-\d{2}-\d{2}\.zip$/);
  await expect(page.getByText('Done. 10 documents signed.')).toBeVisible({ timeout: 15000 });

  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const archive = await readFile(downloadPath as string);
  const files = unzipSync(new Uint8Array(archive));
  const fileNames = Object.keys(files).sort();

  expect(fileNames).toEqual(fixtures.map((fixture) => fixture.name.replace('.pdf', '-signed.pdf')).sort());

  for (const [fileName, pdfBytes] of Object.entries(files)) {
    const pdf = await PDFDocument.load(pdfBytes);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdfBytes.byteLength).toBeGreaterThan(sourceSizes[fileName.replace('-signed.pdf', '.pdf')] ?? 0);
    // Extraction, not content-stream bytes: the bundled subset font encodes
    // glyph ids, so the sentinel's ASCII hex no longer appears in the stream.
    const extracted = await extractPageText(pdfBytes, 0);
    expect(extracted).toContain(BATCH_SENTINEL);
  }

  expect(requests).toEqual([]);
});

test('variable-length stack: last-page copy places on every document final page', async ({ page }) => {
  test.setTimeout(180000);
  const lengths = [3, 4, 5];
  const fixtures = await Promise.all(lengths.map(async (pages, index) => ({
    name: `lease-${pages}p.pdf`,
    mimeType: 'application/pdf',
    buffer: await createBatchPdf(`LEASE${index + 1}`, pages)
  })));

  await page.goto('/');
  await waitForRuntimeReady(page);
  await page.locator('input[accept="application/pdf"]').setInputFiles(fixtures);
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 });

  // Place a text stamp on the FINAL page of the 3-page source.
  await openQueuedDocument(page, 'lease-3p.pdf');
  await page.getByRole('button', { name: /Page 3/ }).click();
  await page.getByRole('button', { name: 'Add library item' }).click();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('main textarea').last().fill('FINAL-PAGE OK');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'All documents' }).click();
  // The workflow strip promotes the placed document once it has placements.
  await expect(page.getByTestId('batch-workflow-strip')).toBeVisible();
  await page.getByRole('button', { name: /Copy to all/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // The strip CTA and the dialog default to Last-Page anchoring: every target
  // maps to its own final page (3p→3, 4p→4, 5p→5).
  await expect(page.getByTestId('target-page').first()).toContainText('Page 4 (last)');
  await page.getByRole('button', { name: /Copy to 2 documents/ }).click();
  await expect(page.getByText('Applied to 2 documents.')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all' }).click();
  const download = await downloadPromise;
  const zipPath = 'artifacts/readiness/R06/variable-length.zip';
  await download.saveAs(zipPath);

  const zip = unzipSync(new Uint8Array(await readFile(zipPath)));
  const names = Object.keys(zip).sort();
  expect(names).toHaveLength(3);
  for (const [index, name] of names.entries()) {
    const signed = await PDFDocument.load(zip[name]);
    expect(signed.getPageCount()).toBe(lengths[index]);
    const text = await extractLastPageText(zip[name], lengths[index] - 1);
    expect(text).toContain('FINAL-PAGE OK');
  }
});

async function extractLastPageText(pdfBytes: Uint8Array, zeroBasedPage: number): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: pdfBytes, isEvalSupported: false, useSystemFonts: true }).promise;
  const page = await doc.getPage(zeroBasedPage + 1);
  const content = await page.getTextContent();
  await doc.destroy();
  return content.items.map((item) => (item as { str?: string }).str ?? '').join(' ');
}

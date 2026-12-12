import { expect, test } from '@playwright/test';
import { createBatchPdf, createSamplePdf, waitForRuntimeReady } from './helpers/fixtures';

// R03 intake ceilings: the 51st document is refused before parsing, mixed
// batches report per file, and non-PDF native drops never navigate away.
test('refuses the 51st document of an oversized batch without parsing it', async ({ page }) => {
  test.setTimeout(120000);

  const onePagePdf = await createBatchPdf('intake-limit', 1);
  const files = Array.from({ length: 51 }, (_, index) => ({
    name: `doc-${String(index).padStart(2, '0')}.pdf`,
    mimeType: 'application/pdf',
    buffer: onePagePdf
  }));

  await page.goto('/');
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible();
  await waitForRuntimeReady(page);
  await waitForRuntimeReady(page);
  await page.locator('input[accept="application/pdf"]').setInputFiles(files);

  // 50 documents make it in; the 51st is named in the refusal.
  await expect(page.getByText('50 documents loaded.')).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('queue-row').filter({ hasText: 'doc-49.pdf' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'doc-50.pdf — Session limit is 50 documents.' })).toBeVisible();
  await expect(page.getByTestId('queue-row').filter({ hasText: 'doc-50.pdf' })).toHaveCount(0);
});

test('accepts the valid subset of a mixed batch and reports each rejected file', async ({ page }) => {
  test.setTimeout(90000);

  await page.goto('/');
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible();
  await waitForRuntimeReady(page);
  await waitForRuntimeReady(page);

  const pdfBuffer = await createBatchPdf('mixed-batch', 1);
  await page.locator('input[accept="application/pdf"]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: pdfBuffer },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf') },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: pdfBuffer }
  ]);

  await expect(page.getByText('2 documents loaded.')).toBeVisible();
  await expect(page.getByTestId('queue-row').filter({ hasText: 'first.pdf' })).toBeVisible();
  await expect(page.getByTestId('queue-row').filter({ hasText: 'second.pdf' })).toBeVisible();
  await expect(page.getByTestId('queue-row').filter({ hasText: 'notes.txt' })).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'notes.txt — PDF only for now.' })).toBeVisible();
});

test('a native drop of a non-PDF never navigates away', async ({ page }) => {
  test.setTimeout(90000);

  await page.goto('/');
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible();
  await waitForRuntimeReady(page);
  await waitForRuntimeReady(page);
  const urlBefore = page.url();

  await page.evaluate(() => {
    const file = new File(['plain text'], 'notes.txt', { type: 'text/plain' });
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    const target = document.querySelector('section');
    if (!target) {
      throw new Error('Expected drop target section');
    }
    target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  });

  await expect(page.getByRole('status').filter({ hasText: 'notes.txt — PDF only for now.' })).toBeVisible();
  expect(page.url()).toBe(urlBefore);
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible();
  await waitForRuntimeReady(page);
  await waitForRuntimeReady(page);
});

// AC-5.2: intake is non-blocking. Drops are accepted while the signing runtime
// is still preparing, held in the intake list, and processed once ready.
test('accepts drops while the runtime is still preparing and processes them once ready', async ({ page }) => {
  test.setTimeout(120000);

  // Hold every bundle chunk briefly so intake begins before readiness resolves.
  await page.route(/\/assets\/.+\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });

  const onePagePdf = await createBatchPdf('warmup', 1);
  await page.goto('/');
  await expect(page.getByTestId('runtime-readiness')).toContainText('Preparing the offline signing runtime…', { timeout: 60000 });
  await page.locator('input[accept="application/pdf"]').setInputFiles([
    { name: 'warm-a.pdf', mimeType: 'application/pdf', buffer: onePagePdf },
    { name: 'warm-b.pdf', mimeType: 'application/pdf', buffer: onePagePdf }
  ]);

  // Held in the intake list, not rejected and not committed yet.
  await expect(page.getByText('Preparing runtime…')).toHaveCount(2);
  await expect(page.getByTestId('queue-row')).toHaveCount(0);

  // Readiness resolves, the held files process, and two documents land in the
  // queue. Committing leaves the drop zone, so the readiness strip goes with it.
  await expect(page.getByTestId('queue-row').filter({ hasText: 'warm-a.pdf' })).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('queue-row').filter({ hasText: 'warm-b.pdf' })).toBeVisible();
  await page.unroute(/\/assets\/.+\.js$/);
});

// AC-5.2 unhappy path: when preparation fails while files are queued, the
// intake list reports it cleanly and offers the retry action.
test('reports runtime preparation failure for queued files with the retry action', async ({ page }) => {
  test.setTimeout(120000);

  // Stall the flatten worker until a drop is queued, then fail it, so
  // readiness is guaranteed to resolve only after files are pending.
  let releaseFlattenWorker: (() => void) | undefined;
  const flattenHeld = new Promise<void>((resolve) => { releaseFlattenWorker = resolve; });
  await page.route(/\/assets\/flatten\.worker-/, async (route) => {
    await flattenHeld;
    await route.abort();
  });

  await page.goto('/');
  await page.locator('input[accept="application/pdf"]').setInputFiles({
    name: 'held.pdf',
    mimeType: 'application/pdf',
    buffer: await createSamplePdf()
  });
  await expect(page.getByText('Preparing runtime…')).toBeVisible();

  releaseFlattenWorker?.();

  await expect(page.getByText('The signing runtime failed to prepare. Retry preparation, then drop the files again.')).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('runtime-retry')).toBeVisible();

  // Retry preparation reloads into a working runtime; held files were
  // in-memory only, so the Work Session starts clean.
  await page.unroute(/\/assets\/flatten\.worker-/);
  await page.getByTestId('intake-runtime-retry').click();
  await expect(page.getByText('Drop a PDF anywhere.')).toBeVisible({ timeout: 60000 });
  await waitForRuntimeReady(page);
  await expect(page.getByTestId('queue-row')).toHaveCount(0);
});

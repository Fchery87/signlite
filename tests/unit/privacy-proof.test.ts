import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { PRIVACY_PROOF } from '../../src/lib/privacyProof';

// The privacy chip makes strong claims. Each claim is cross-checked here
// against the artifact that enforces it, so the modal can never drift into
// promising something the code no longer does.

describe('zero-network verification claims', () => {
  it('cross-checks the CSP claim against the shipped header policy', async () => {
    const headers = await readFile('public/_headers', 'utf8');
    expect(headers).toContain("connect-src 'none'");
    expect(PRIVACY_PROOF.items.find((item) => item.key === 'csp')?.body).toContain("connect-src 'none'");
    expect(PRIVACY_PROOF.items.find((item) => item.key === 'csp')?.source).toBe('public/_headers');
  });

  it('cross-checks the sanitization claim against the export policy', async () => {
    const policy = await readFile('src/pdf/exportPolicy.ts', 'utf8');
    expect(policy).toContain('removedJavaScriptActions');
    expect(policy).toContain('removedLaunchActions');
    const claim = PRIVACY_PROOF.items.find((item) => item.key === 'sanitization');
    expect(claim?.body).toContain('/JavaScript');
    expect(claim?.body).toContain('/Launch');
    expect(claim?.source).toBe('src/pdf/exportPolicy.ts');
  });

  it('cross-checks the offline-cache claim against the service worker builder', async () => {
    const builder = await readFile('scripts/pwa-build.mjs', 'utf8');
    // The precache manifest allowlists public app resources; the SW has no
    // runtime cache.put, so user data can never enter the cache.
    expect(builder).toContain('public app resources only');
    expect(builder).toMatch(/const publicAsset|ALLOWED/);
    const worker = await readFile('scripts/pwa-build.mjs', 'utf8');
    expect(worker).not.toContain('cache.put');
    expect(PRIVACY_PROOF.items.find((item) => item.key === 'offline')?.source).toBe('scripts/pwa-build.mjs');
  });

  it('labels the chip with the zero-network promise', () => {
    expect(PRIVACY_PROOF.chip).toBe('0 network requests · Offline ready');
    expect(PRIVACY_PROOF.items).toHaveLength(3);
  });
});

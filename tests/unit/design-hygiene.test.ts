import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Atelier Paper copy hygiene (spec AC-2.3): user-facing copy lives in
// src/lib/strings.ts, and styling uses only semantic design tokens. This test
// reads the component sources so a regression fails with the offending file
// named instead of surfacing as an off-palette UI diff.

const COMPONENT_DIRS = ['src/components', 'src'];

async function collectSources(): Promise<string[]> {
  const files: string[] = [];
  async function walk(dir: string) {
    for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
      if (entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        files.push(join(entry.parentPath, entry.name));
      }
    }
  }
  for (const dir of COMPONENT_DIRS) await walk(dir);
  return files;
}

// Raw Tailwind palette utilities are off-limits: only semantic tokens
// (ink, mist, surface, quiet, line, accent, success, warning, danger, …).
const BANNED_CLASS_PATTERN = /(?:text|bg|border|ring|fill|stroke|from|to|via)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}/;

// Copy may not be manufactured by slicing a shared string: slicing
// 'Signatures' into 'Signature' broke singular/plural intent and hid the
// label from translation audits. Add explicit strings instead.
const BANNED_STRING_SLICING = /STRINGS\.[\w.]+\.slice\(/;

const BANNED_LITERALS = ["'Draw initials'", "'Type initials'", '"Draw initials"', '"Type initials"'];

describe('Atelier Paper copy and token hygiene', () => {
  it('bans raw Tailwind palette classes outside generated code', async () => {
    const sources = await collectSources();
    expect(sources.length).toBeGreaterThan(20);
    const offenders: string[] = [];
    for (const file of sources) {
      const content = await readFile(file, 'utf8');
      const match = content.match(BANNED_CLASS_PATTERN);
      if (match) offenders.push(`${file}: ${match[0]}`);
    }
    expect(offenders).toEqual([]);
  });

  it('bans manufacturing copy by slicing STRINGS values', async () => {
    const sources = await collectSources();
    const offenders: string[] = [];
    for (const file of sources) {
      const content = await readFile(file, 'utf8');
      if (BANNED_STRING_SLICING.test(content)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('bans hard-coded capture-modal titles outside the strings module', async () => {
    const sources = (await collectSources()).filter((file) => !file.includes('strings.ts'));
    const offenders: string[] = [];
    for (const file of sources) {
      const content = await readFile(file, 'utf8');
      for (const literal of BANNED_LITERALS) {
        if (content.includes(literal)) offenders.push(`${file}: ${literal}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

/// <reference types="node" />
/**
 * One source for web and React Native, and every colour the host's theme's.
 *
 * Failures every rendering test here is blind to:
 *
 * - Buttons written as palette classes (`bg-neutral-900 text-white`,
 *   `bg-theme-primary`). A host's Tailwind generates rules for the classes
 *   it scans, so these had no background at all: white text on the page.
 * - A platform import (`react-dom`, `react-native`, a platform component
 *   library) in the shared source: the other platform's bundle breaks.
 *   ESLint forbids these too; this holds the published source to it.
 * - NativeWind styles a `className` only in JSX the *app's* Babel compiles,
 *   so Metro must be handed `src` (the `react-native` export condition,
 *   ahead of `import`), and `src` must be published.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const sources = walk(SRC)
  .filter(path => /\.tsx?$/.test(path))
  .map(path => ({
    name: relative(SRC, path),
    text: readFileSync(path, 'utf8'),
  }));

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

/** Deliberately empty. An exemption is a decision somebody writes down. */
const ALLOWED: readonly string[] = [];

const PALETTE =
  /\b(?:bg|text|border|ring|divide)-(?:(?:blue|red|green|amber|yellow|gray|neutral|slate|zinc|stone|indigo|purple|pink|orange)-\d{2,3}|white|black(?!\/))\b/g;

const PLATFORM_IMPORT =
  /from\s+'(react-dom(?:\/[^']*)?|react-native(?:-svg)?|nativewind|@sudobility\/components(?:-rn)?(?:\/[^']*)?|@sudobility\/building_blocks(?:_rn)?)'/g;

describe('the design system is the only source of colour', () => {
  it('reads every source', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it.each(sources)('$name names no palette colour', ({ text }) => {
    const found = (text.match(PALETTE) ?? []).filter(
      cls => !ALLOWED.includes(cls)
    );
    expect(found).toEqual([]);
  });

  it.each(sources)('$name uses no theme-* class', ({ text }) => {
    // `theme-*` colours are one host's Tailwind extension, not the preset's.
    expect(text.match(/\b(?:bg|text|border)-theme-[a-z-]+/g) ?? []).toEqual([]);
  });

  it('bundles no design system: the host themes its own copy', () => {
    expect(pkg.dependencies?.['@sudobility/design']).toBeUndefined();
    expect(pkg.dependencies?.['@sudobility/ui']).toBeUndefined();
    expect(pkg.peerDependencies['@sudobility/ui']).toBeDefined();
  });
});

describe('one source for web and React Native', () => {
  it.each(sources)('$name imports no platform package', ({ text }) => {
    expect([...text.matchAll(PLATFORM_IMPORT)].map(m => m[1])).toEqual([]);
  });

  it('hands Metro the source, ahead of the compiled build', () => {
    const conditions = Object.keys(pkg.exports['.']);
    expect(pkg.exports['.']['react-native']).toBe('./src/index.ts');
    expect(conditions.indexOf('react-native')).toBeGreaterThan(-1);
    expect(conditions.indexOf('react-native')).toBeLessThan(
      conditions.indexOf('import')
    );
    expect(pkg.files).toContain('src');
  });

  it('needs each purchase SDK only where a purchase is made', () => {
    for (const sdk of ['@revenuecat/purchases-js', 'react-native-purchases']) {
      expect(pkg.peerDependencies[sdk], sdk).toBeDefined();
      expect(pkg.peerDependenciesMeta[sdk].optional, sdk).toBe(true);
    }
  });
});

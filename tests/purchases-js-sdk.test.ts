/// <reference types="node" />
/**
 * The RevenueCat SDKs are loaded by `@sudobility/payments` and by nothing
 * here: no source file names either of them, so what an iOS, Android or
 * macOS bundle holds of the web SDK (nothing) is the library's to decide.
 * Every adapter function stays exported on every platform; the web ones
 * work where the platform sells through RevenueCat Web Billing (the web,
 * Windows) and say why they cannot be used elsewhere.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { keysFor } from './keys';
import { usePaymentsPlatform } from './payments-platform';

const SRC = join(__dirname, '..', 'src');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const sources = walk(SRC).map(path => ({
  name: relative(SRC, path),
  text: readFileSync(path, 'utf8'),
}));

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('@revenuecat/purchases-js');
  vi.doUnmock('@sudobility/ui');
  usePaymentsPlatform('web');
});

describe('where the SDKs are loaded', () => {
  it.each([
    '@revenuecat/purchases-js',
    'purchases-js',
    'react-native-purchases',
  ])('no source file names %s, not even in a comment', sdk => {
    expect(
      sources.filter(({ text }) => text.includes(sdk)).map(({ name }) => name)
    ).toEqual([]);
  });

  it('has no SDK loader of its own any more', () => {
    expect(
      sources
        .map(({ name }) => name)
        .filter(name => /purchases-.*sdk/.test(name))
    ).toEqual([]);
  });

  it('reaches RevenueCat through @sudobility/payments, from the adapter only (the checkout route takes its URL helpers)', () => {
    expect(
      sources
        .filter(({ text }) => /from '@sudobility\/payments'/.test(text))
        .map(({ name }) => name)
    ).toEqual([
      join('adapters', 'index.ts'),
      join('adapters', 'revenuecat.ts'),
      'checkout.ts',
    ]);
  });
});

describe.each(['web', 'windows'])(
  'on %s (RevenueCat Web Billing)',
  platform => {
    it('the adapter configures the SDK the library imports', async () => {
      const configure = vi.fn(() => ({
        setAttributes: vi.fn(async () => undefined),
        close: vi.fn(),
      }));
      vi.doMock('@revenuecat/purchases-js', () => ({
        Purchases: { configure },
      }));
      usePaymentsPlatform(platform);
      const web = await import('../src/adapters');
      web.configureCreditPayments({ keys: keysFor('rc_web_key') });
      await web.setCreditUser('user-1', 'a@b.c');
      expect(configure).toHaveBeenCalledWith({
        apiKey: 'rc_web_key',
        appUserId: 'user-1',
      });
      expect(web.hasCreditUser()).toBe(true);
      web.clearCreditUser();
      expect(web.hasCreditUser()).toBe(false);
    });
  }
);

// macOS was in the group above until @sudobility/payments: the platform
// decides the store now (plan `payments.md`, decisions 1 and 2), and a macOS
// build does not hold the web SDK either.
describe.each(['ios', 'android', 'macos'])(
  'on %s (the store file of @sudobility/payments, as Metro resolves it)',
  os => {
    it('the adapter never touches the web SDK', async () => {
      const sdk = vi.fn(() => ({}));
      vi.doMock('@revenuecat/purchases-js', sdk);
      usePaymentsPlatform(os);
      const adapters = await import('../src/adapters');
      adapters.configureCreditPayments({ keys: { web: 'rc_web_key' } });
      // No key for this platform: a user is ignored, nothing is loaded.
      await expect(adapters.setCreditUser('user-1')).resolves.toBeUndefined();
      expect(adapters.hasCreditUser()).toBe(false);
      expect(sdk).not.toHaveBeenCalled();
    });

    it('exports every name the web build exports', async () => {
      const webSurface = Object.keys(await import('../src')).sort();
      vi.resetModules();
      usePaymentsPlatform(os);
      vi.doMock('@sudobility/ui', async importOriginal => ({
        ...(await importOriginal<Record<string, unknown>>()),
        UI_PLATFORM: os,
      }));
      const nativeSurface = Object.keys(await import('../src')).sort();
      expect(nativeSurface).toEqual(webSurface);
      for (const name of [
        'configureCreditPayments',
        'createCreditAdapter',
        'setCreditUser',
        'clearCreditUser',
        'hasCreditUser',
        'CreditStorePage',
      ]) {
        expect(nativeSurface).toContain(name);
      }
    });
  }
);

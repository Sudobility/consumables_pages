/**
 * Which build of `@sudobility/payments` a test runs against.
 *
 * The library picks its store from a platform file: Metro resolves
 * `./store` to `store.ios` / `.android` / `.macos` / `.windows`, a web
 * bundler to `store`. vitest resolves the web one, so a test that runs as
 * another platform points `./store` at that platform's file, the same way
 * Metro would. Everything else in the library is the real code; only the
 * SDK modules it loads are mocked by the tests.
 */
import { vi } from 'vitest';

const STORE = '../node_modules/@sudobility/payments/dist/store.js';

const FILES: Record<string, () => Promise<unknown>> = {
  ios: () => import('../node_modules/@sudobility/payments/dist/store.ios.js'),
  android: () =>
    import('../node_modules/@sudobility/payments/dist/store.android.js'),
  macos: () =>
    import('../node_modules/@sudobility/payments/dist/store.macos.js'),
  windows: () =>
    import('../node_modules/@sudobility/payments/dist/store.windows.js'),
};

/** What the Windows file takes from `react-native`. */
export const reactNative = {
  Linking: { openURL: vi.fn(async (_url: string) => undefined) },
  AppState: {
    addEventListener: vi.fn(
      (_event: string, _listener: (state: string) => void) => undefined
    ),
  },
};

/** Call before importing the code under test (after `vi.resetModules()`). */
export function usePaymentsPlatform(os: string): void {
  if (os === 'web') {
    vi.doUnmock(STORE);
    return;
  }
  // Only the Windows file imports it; the real one is not for Node.
  if (os === 'windows') vi.doMock('react-native', () => reactNative);
  vi.doMock(STORE, FILES[os]);
}

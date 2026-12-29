/**
 * The platform-neutral adapter functions pick the SDK from `UI_PLATFORM`:
 * `@revenuecat/purchases-js` on web, `react-native-purchases` on every React
 * Native platform. The two adapters themselves are tested on their own
 * (`revenuecat-rn.test.ts`, `native-credit-adapter.test.ts`).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const web = {
  configureConsumablesWebAdapter: vi.fn(),
  createConsumablesWebAdapter: vi.fn(() => ({ name: 'web' })),
  setConsumablesWebUser: vi.fn(async () => undefined),
  clearConsumablesWebUser: vi.fn(),
  hasConsumablesWebUser: vi.fn(() => true),
};
const rn = {
  configureConsumablesRNAdapter: vi.fn(),
  createConsumablesRNAdapter: vi.fn(() => ({ name: 'rn' })),
  setConsumablesRNUser: vi.fn(async () => undefined),
  clearConsumablesRNUser: vi.fn(async () => undefined),
  hasConsumablesRNUser: vi.fn(() => false),
  createNativeCreditAdapter: vi.fn(),
};

async function load(platform: string) {
  vi.resetModules();
  vi.doMock('@sudobility/ui', () => ({ UI_PLATFORM: platform }));
  vi.doMock('../src/adapters/revenuecat-web', () => web);
  vi.doMock('../src/adapters/revenuecat-rn', () => rn);
  return import('../src/adapters');
}

afterEach(() => {
  vi.clearAllMocks();
  vi.doUnmock('@sudobility/ui');
  vi.doUnmock('../src/adapters/revenuecat-web');
  vi.doUnmock('../src/adapters/revenuecat-rn');
});

describe('on web', () => {
  it('uses the purchases-js adapter', async () => {
    const adapters = await load('web');
    adapters.configureConsumablesAdapter('rc_key');
    expect(adapters.createConsumablesAdapter()).toEqual({ name: 'web' });
    await adapters.setConsumablesUser('user_1', 'ada@example.com');
    await adapters.clearConsumablesUser();
    expect(adapters.hasConsumablesUser()).toBe(true);

    expect(web.configureConsumablesWebAdapter).toHaveBeenCalledWith('rc_key');
    expect(web.setConsumablesWebUser).toHaveBeenCalledWith(
      'user_1',
      'ada@example.com'
    );
    expect(web.clearConsumablesWebUser).toHaveBeenCalledTimes(1);
    expect(rn.configureConsumablesRNAdapter).not.toHaveBeenCalled();
    expect(rn.createConsumablesRNAdapter).not.toHaveBeenCalled();
  });
});

describe.each(['ios', 'android', 'macos', 'windows'])('on %s', platform => {
  it('uses the react-native-purchases adapter', async () => {
    const adapters = await load(platform);
    adapters.configureConsumablesAdapter('rc_key');
    expect(adapters.createConsumablesAdapter()).toEqual({ name: 'rn' });
    await adapters.setConsumablesUser('user_1');
    await adapters.clearConsumablesUser();
    expect(adapters.hasConsumablesUser()).toBe(false);

    expect(rn.configureConsumablesRNAdapter).toHaveBeenCalledWith('rc_key');
    expect(rn.setConsumablesRNUser).toHaveBeenCalledWith('user_1', undefined);
    expect(rn.clearConsumablesRNUser).toHaveBeenCalledTimes(1);
    expect(web.configureConsumablesWebAdapter).not.toHaveBeenCalled();
    expect(web.createConsumablesWebAdapter).not.toHaveBeenCalled();
  });
});

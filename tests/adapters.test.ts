/**
 * The platform-neutral adapter functions sell through the store
 * `@sudobility/payments` has on the platform: RevenueCat Web Billing
 * (`@revenuecat/purchases-js`) on the web and Windows, the platform store
 * (`react-native-purchases`) on iOS, Android and macOS. The library runs
 * for real; the two SDK modules are stubbed. The mapping itself is tested
 * in `revenuecat-rn.test.ts` and `revenuecat-web.test.ts`.
 */
import Module from 'node:module';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { keysFor } from './keys';
import { usePaymentsPlatform } from './payments-platform';

const web = vi.hoisted(() => {
  const instance = {
    getOfferings: vi.fn(async () => ({ all: {}, current: null })),
    setAttributes: vi.fn(async () => undefined),
    close: vi.fn(),
  };
  return {
    instance,
    configure: vi.fn((_config: unknown) => instance),
    generate: vi.fn(() => '$RCAnonymousID:generated'),
  };
});
vi.mock('@revenuecat/purchases-js', () => ({
  Purchases: {
    configure: web.configure,
    generateRevenueCatAnonymousAppUserId: web.generate,
  },
}));

const store = {
  configure: vi.fn(),
  logIn: vi.fn(async (_id: string) => ({})),
  logOut: vi.fn(async () => ({})),
  setAttributes: vi.fn(async () => undefined),
  getOfferings: vi.fn(async () => ({ all: {}, current: null })),
};

const loader = Module as unknown as {
  _load: (request: string, ...rest: unknown[]) => unknown;
};
const realLoad = loader._load;
beforeAll(() => {
  loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
    if (request === 'react-native-purchases') {
      return { __esModule: true, default: store };
    }
    return realLoad.call(this, request, ...rest);
  };
});
afterAll(() => {
  loader._load = realLoad;
});

async function load(platform: string) {
  vi.resetModules();
  usePaymentsPlatform(platform);
  return import('../src/adapters');
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  usePaymentsPlatform('web');
});

describe.each(['web', 'windows'])('on %s', platform => {
  it('sells through RevenueCat Web Billing', async () => {
    const adapters = await load(platform);
    adapters.configureCreditPayments({ keys: keysFor('rc_key') });
    const adapter = adapters.createCreditAdapter();

    await adapter.getOfferings();
    expect(web.configure).toHaveBeenCalledWith({
      apiKey: 'rc_key',
      appUserId: '$RCAnonymousID:generated',
    });

    await adapters.setCreditUser('user_1', 'ada@example.com');
    expect(web.configure).toHaveBeenLastCalledWith({
      apiKey: 'rc_key',
      appUserId: 'user_1',
    });
    expect(web.instance.setAttributes).toHaveBeenCalledWith({
      email: 'ada@example.com',
    });
    expect(adapters.hasCreditUser()).toBe(true);

    await adapters.clearCreditUser();
    expect(adapters.hasCreditUser()).toBe(false);

    expect(store.configure).not.toHaveBeenCalled();
    expect(store.logIn).not.toHaveBeenCalled();
  });
});

describe.each(['ios', 'android', 'macos'])('on %s', platform => {
  it('sells through the platform store', async () => {
    const adapters = await load(platform);
    adapters.configureCreditPayments({ keys: keysFor('rc_key') });
    const adapter = adapters.createCreditAdapter();

    await adapter.getOfferings();
    expect(store.configure).toHaveBeenCalledWith({ apiKey: 'rc_key' });

    await adapters.setCreditUser('user_1');
    expect(store.logIn).toHaveBeenCalledWith('user_1');
    expect(adapters.hasCreditUser()).toBe(true);

    await adapters.clearCreditUser();
    expect(store.logOut).toHaveBeenCalledTimes(1);
    expect(adapters.hasCreditUser()).toBe(false);

    expect(web.configure).not.toHaveBeenCalled();
  });
});

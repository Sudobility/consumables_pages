/**
 * The credit adapter over the real `@sudobility/payments`, with only the
 * SDK modules stubbed: what the former adapters (`revenuecat-web.ts`,
 * `revenuecat-rn.ts`) did that the library would do differently by default,
 * held here so it stays as it was (`@sudobility/payments` `docs/mapping.md`,
 * "Differences"), and what is the credit stack's own (credits, the
 * confirmed transaction, the result the API records).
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
import { reactNative, usePaymentsPlatform } from './payments-platform';

const client = vi.hoisted(() => ({
  refreshConsumablesBalance: vi.fn(async () => undefined),
}));
vi.mock('@sudobility/consumables_client', () => client);

const web = vi.hoisted(() => {
  class PurchasesError extends Error {
    constructor(
      readonly errorCode: number,
      message: string
    ) {
      super(message);
    }
  }
  const product = {
    identifier: 'credits_5',
    title: '5 Credits',
    description: '',
    currentPrice: {
      amountMicros: 4_990_000,
      formattedPrice: '$4.99',
      currency: 'USD',
    },
    metadata: { credits: 5 },
  };
  const pkg = {
    identifier: 'pkg_5',
    packageType: 'custom',
    rcBillingProduct: product,
  };
  const free = {
    identifier: 'pkg_free',
    packageType: 'custom',
    rcBillingProduct: {
      identifier: 'credits_free',
      title: 'Free',
      description: 'Nothing',
      currentPrice: null,
    },
  };
  const offerings = {
    all: {
      credits: {
        identifier: 'credits',
        metadata: { tier: 'standard' },
        availablePackages: [pkg],
      },
      bonus: { identifier: 'bonus', metadata: null, availablePackages: [free] },
    },
    current: null,
  };
  const bought = {
    customerInfo: { activeSubscriptions: new Set(), entitlements: {} },
    storeTransaction: {
      storeTransactionId: 'txn_web',
      productIdentifier: 'credits_5',
      purchaseDate: new Date('2027-01-01T00:00:00Z'),
    },
  };
  const instance = {
    getOfferings: vi.fn(async (_params?: unknown) => offerings),
    setAttributes: vi.fn(async (_attributes: unknown) => undefined),
    purchase: vi.fn(async (_params: unknown) => bought),
    close: vi.fn(),
  };
  return {
    PurchasesError,
    pkg,
    free,
    bought,
    instance,
    configure: vi.fn(
      (_config: { apiKey: string; appUserId: string }) => instance
    ),
    generate: vi.fn(() => '$RCAnonymousID:generated'),
  };
});
const webSdkModule = () => ({
  Purchases: {
    configure: web.configure,
    generateRevenueCatAnonymousAppUserId: web.generate,
  },
  PurchasesError: web.PurchasesError,
  ErrorCode: { UserCancelledError: 1 },
});
vi.mock('@revenuecat/purchases-js', () => webSdkModule());

const storePackage = {
  identifier: 'pkg_5',
  product: {
    identifier: 'credits_5',
    title: '5 Credits',
    price: 4.99,
    priceString: '$4.99',
    currencyCode: 'USD',
    metadata: { credits: 5 },
  },
};
function createStoreSdk() {
  return {
    configure: vi.fn(),
    logIn: vi.fn(async (_id: string) => ({})),
    logOut: vi.fn(async () => ({})),
    setEmail: vi.fn(async (_email: string) => undefined),
    setAttributes: vi.fn(async (_attributes: unknown) => undefined),
    getOfferings: vi.fn(async () => ({
      all: {
        credits: {
          identifier: 'credits',
          metadata: null,
          availablePackages: [storePackage],
        },
      },
    })),
    purchasePackage: vi.fn(async (_pkg: unknown): Promise<unknown> => ({
      productIdentifier: 'credits_5',
      transaction: { transactionIdentifier: 'txn_result' },
      customerInfo: { nonSubscriptionTransactions: [] },
    })),
  };
}
let storeSdk: ReturnType<typeof createStoreSdk>;

const loader = Module as unknown as {
  _load: (request: string, ...rest: unknown[]) => unknown;
};
const realLoad = loader._load;
beforeAll(() => {
  loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
    if (request === 'react-native-purchases') {
      return { __esModule: true, default: storeSdk };
    }
    return realLoad.call(this, request, ...rest);
  };
});
afterAll(() => {
  loader._load = realLoad;
});

async function load(os: string) {
  vi.resetModules();
  usePaymentsPlatform(os);
  return import('../src/adapters');
}

beforeEach(() => {
  vi.clearAllMocks();
  storeSdk = createStoreSdk();
});
afterEach(() => {
  vi.restoreAllMocks();
  usePaymentsPlatform('web');
});

const buy = { packageId: 'pkg_5', offeringId: 'credits' };

describe('Web Billing on the web', () => {
  async function signedIn() {
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });
    const adapter = a.createCreditAdapter();
    await adapter.setUserId?.('user_1', 'ada@example.com');
    return { a, adapter };
  }

  it('reads the catalog as a new anonymous user, and converts it', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });

    const { all } = await a.createCreditAdapter().getOfferings();

    expect(web.generate).toHaveBeenCalledTimes(1);
    expect(web.configure).toHaveBeenCalledWith({
      apiKey: 'rc_web_key',
      appUserId: '$RCAnonymousID:generated',
    });
    expect(all).toEqual({
      credits: {
        identifier: 'credits',
        metadata: { tier: 'standard' },
        packages: [
          {
            packageId: 'pkg_5',
            productId: 'credits_5',
            title: '5 Credits',
            description: null,
            credits: 5,
            price: 4.99,
            priceString: '$4.99',
            currencyCode: 'USD',
          },
        ],
      },
      bonus: {
        identifier: 'bonus',
        metadata: null,
        packages: [
          {
            packageId: 'pkg_free',
            productId: 'credits_free',
            title: 'Free',
            description: 'Nothing',
            credits: 0,
            price: 0,
            priceString: '$0',
            currencyCode: 'USD',
          },
        ],
      },
    });
  });

  it('ignores a user, and refuses the rest, without a key', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = await load('web');
    const adapter = a.createCreditAdapter();

    await expect(a.setCreditUser('user_1')).resolves.toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    await expect(adapter.getOfferings()).rejects.toThrow(
      'RevenueCat not configured'
    );
    await expect(adapter.purchase(buy)).rejects.toThrow(
      'RevenueCat not configured'
    );
    expect(web.configure).not.toHaveBeenCalled();
  });

  it('rethrows what the SDK threw reading the catalog, and names a failure that is not an Error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });
    const adapter = a.createCreditAdapter();

    const down = new Error('Network down');
    web.instance.getOfferings.mockRejectedValueOnce(down);
    await expect(adapter.getOfferings()).rejects.toBe(down);

    web.instance.getOfferings.mockRejectedValueOnce('nope');
    await expect(adapter.getOfferings()).rejects.toThrow(
      'Unable to load RevenueCat offerings'
    );
  });

  it('drops a sign-in that a sign-out overtook', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });

    const pending = a.setCreditUser('user_1');
    a.clearCreditUser();
    await pending;

    expect(a.hasCreditUser()).toBe(false);
    expect(web.configure).not.toHaveBeenCalled();
  });

  it('ends as the user asked for last', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });

    await Promise.all([
      a.setCreditUser('user_1'),
      a.setCreditUser('user_2'),
      a.setCreditUser('user_2'),
    ]);

    expect(
      web.configure.mock.calls.map(([config]) => config.appUserId)
    ).toEqual(['user_2']);
  });

  it('is refused until a user is set', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });
    await expect(a.createCreditAdapter().purchase(buy)).rejects.toThrow(
      'RevenueCat user not set'
    );
    expect(web.instance.purchase).not.toHaveBeenCalled();
  });

  it('buys the package alone and reports what the API records', async () => {
    const { adapter } = await signedIn();

    await expect(adapter.purchase(buy)).resolves.toEqual({
      transactionId: 'txn_web',
      productId: 'credits_5',
      credits: 5,
      priceCents: 499,
      currency: 'USD',
      source: 'web',
    });
    expect(web.instance.purchase).toHaveBeenCalledWith({ rcPackage: web.pkg });
  });

  it('does not look past the offering named; looks everywhere when it is unknown', async () => {
    const { adapter } = await signedIn();

    await expect(
      adapter.purchase({ packageId: 'pkg_free', offeringId: 'credits' })
    ).rejects.toThrow('Package not found: pkg_free');

    web.instance.purchase.mockResolvedValueOnce({
      ...web.bought,
      storeTransaction: {
        ...web.bought.storeTransaction,
        productIdentifier: 'credits_free',
      },
    });
    await expect(
      adapter.purchase({ packageId: 'pkg_free', offeringId: 'gone' })
    ).resolves.toMatchObject({
      productId: 'credits_free',
      priceCents: 0,
      currency: 'USD',
      credits: 0,
    });
  });

  it.each([
    ['no transaction', { storeTransaction: null }],
    [
      'no transaction id',
      { storeTransaction: { productIdentifier: 'credits_5' } },
    ],
    [
      'another product',
      {
        storeTransaction: {
          storeTransactionId: 'txn_web',
          productIdentifier: 'credits_100',
        },
      },
    ],
  ])(
    'refuses a purchase the store has not confirmed (%s)',
    async (_n, result) => {
      const { adapter } = await signedIn();
      web.instance.purchase.mockResolvedValueOnce({
        ...web.bought,
        ...result,
      } as never);

      await expect(adapter.purchase(buy)).rejects.toThrow(
        'The store has not confirmed this credit purchase yet.'
      );
    }
  );

  it('marks a cancelled checkout so the prepared checkout is released', async () => {
    const { adapter } = await signedIn();
    web.instance.purchase.mockRejectedValueOnce(
      new web.PurchasesError(1, 'User cancelled')
    );

    const rejection = await adapter.purchase(buy).catch(error => error);

    expect(rejection).toBeInstanceOf(Error);
    expect(rejection.message).toBe('User cancelled');
    expect(rejection.userCancelled).toBe(true);
  });

  it('rejects any other failure with the SDK’s own error', async () => {
    const { adapter } = await signedIn();
    const declined = new web.PurchasesError(7, 'Card declined');
    web.instance.purchase.mockRejectedValueOnce(declined);

    const rejection = await adapter.purchase(buy).catch(error => error);

    expect(rejection).toBe(declined);
    expect(rejection.userCancelled).toBeUndefined();
  });

  it('is not made for a user who left before the checkout', async () => {
    const { a, adapter } = await signedIn();
    web.instance.getOfferings.mockImplementationOnce(async () => {
      a.clearCreditUser();
      return { all: { credits: { availablePackages: [web.pkg] } } } as never;
    });

    await expect(adapter.purchase(buy)).rejects.toThrow(
      'The purchasing account changed.'
    );
    expect(web.instance.purchase).not.toHaveBeenCalled();
  });

  it('is still reported when the user changed while the checkout was open', async () => {
    // The store has charged: the result goes back so the API can record it.
    const { a, adapter } = await signedIn();
    web.instance.purchase.mockImplementationOnce(async () => {
      await a.setCreditUser('user_2');
      return web.bought;
    });

    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      transactionId: 'txn_web',
    });
  });

  it('says so when the web SDK is not installed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.doMock('@revenuecat/purchases-js', () => {
      throw new Error('Cannot find module');
    });
    const a = await load('web');
    a.configureCreditPayments({ keys: keysFor('rc_web_key') });

    const rejection = await a
      .createCreditAdapter()
      .getOfferings()
      .catch(error => error);
    vi.doMock('@revenuecat/purchases-js', () => webSdkModule());

    expect(rejection.message).toMatch(/purchases-js is not installed$/);
  });
});

describe('Web Billing on Windows', () => {
  it('signs in and reads the catalog as the hosts use it (unbound methods)', async () => {
    const a = await load('windows');
    a.configureCreditPayments({ keys: keysFor('rc_windows_key') });
    const { setUserId, getOfferings } = a.createCreditAdapter();

    await setUserId?.('user_1');
    expect(web.configure).toHaveBeenLastCalledWith({
      apiKey: 'rc_windows_key',
      appUserId: 'user_1',
    });
    await expect(getOfferings()).resolves.toMatchObject({
      all: { credits: { packages: [{ packageId: 'pkg_5', credits: 5 }] } },
    });

    await a.setCreditUser('user_2');
    expect(a.hasCreditUser()).toBe(true);
    a.clearCreditUser();
    expect(a.hasCreditUser()).toBe(false);
  });

  it('opens the web checkout when given the site, as a purchase that did not happen here', async () => {
    const a = await load('windows');
    a.configureCreditPayments({
      keys: keysFor('rc_windows_key'),
      siteUrl: 'https://example.com',
    });
    const adapter = a.createCreditAdapter({
      language: () => 'zh-hant',
      workspaceId: () => 'ws_1',
      checkoutOpenedMessage: () => 'Opened (localized).',
    });
    await adapter.setUserId?.('user_1');

    const rejection = await adapter.purchase(buy).catch(error => error);

    expect(reactNative.Linking.openURL).toHaveBeenCalledWith(
      'https://example.com/zh-hant/checkout?kind=credits&workspace=ws_1&package=pkg_5&offering=credits'
    );
    expect(rejection.message).toBe('Opened (localized).');
    expect(rejection.userCancelled).toBe(true);
    expect(rejection.checkoutOpened).toBe(true);
    expect(web.instance.purchase).not.toHaveBeenCalled();
  });

  it('reports a browser that did not open as an error that still releases the checkout', async () => {
    const a = await load('windows');
    a.configureCreditPayments({
      keys: keysFor('rc_windows_key'),
      siteUrl: 'https://example.com',
    });
    const adapter = a.createCreditAdapter({
      checkoutOpenFailedMessage: url => `Could not open ${url}`,
    });
    await adapter.setUserId?.('user_1');
    reactNative.Linking.openURL.mockRejectedValueOnce(new Error('no browser'));

    const rejection = await adapter.purchase(buy).catch(error => error);

    expect(rejection.message).toBe(
      'Could not open https://example.com/en/checkout?kind=credits&package=pkg_5&offering=credits'
    );
    expect(rejection.userCancelled).toBe(true);
    expect(rejection.checkoutOpened).toBe(false);
  });
});

describe('the platform store (what the library would do differently)', () => {
  async function signedIn() {
    const a = await load('ios');
    a.configureCreditPayments({ keys: keysFor('rc_key') });
    const adapter = a.createCreditAdapter();
    await adapter.setUserId?.('user_1', 'ada@example.com');
    return { a, adapter };
  }

  it('records the email as a customer attribute only', async () => {
    await signedIn();
    expect(storeSdk.setAttributes).toHaveBeenCalledWith({
      email: 'ada@example.com',
    });
    expect(storeSdk.setEmail).not.toHaveBeenCalled();
  });

  it('does not log the next user in when the previous one cannot be logged out', async () => {
    const { a } = await signedIn();
    const refused = new Error('logout failed');
    storeSdk.logOut.mockRejectedValueOnce(refused);

    await expect(a.setCreditUser('user_2')).rejects.toBe(refused);

    expect(storeSdk.logIn.mock.calls).toEqual([['user_1']]);
    expect(a.hasCreditUser()).toBe(true);
  });

  it('reports the last earlier transaction, else a placeholder, never the result’s own', async () => {
    const { adapter } = await signedIn();
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);

    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      transactionId: 'rn_1800000000000',
    });

    storeSdk.purchasePackage.mockResolvedValueOnce({
      transaction: { transactionIdentifier: 'txn_result' },
      customerInfo: {
        nonSubscriptionTransactions: [
          { transactionIdentifier: 'txn_old' },
          { transactionIdentifier: 'txn_new' },
        ],
      },
    });
    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      transactionId: 'txn_new',
    });
  });

  it('rejects a cancelled or failed purchase with the SDK’s own error', async () => {
    const { adapter } = await signedIn();
    const cancelled = Object.assign(new Error('Purchase was cancelled.'), {
      userCancelled: true,
      code: '1',
    });
    storeSdk.purchasePackage.mockRejectedValueOnce(cancelled);
    await expect(adapter.purchase(buy)).rejects.toBe(cancelled);

    const failed = Object.assign(new Error('Payment pending'), { code: '20' });
    storeSdk.purchasePackage.mockRejectedValueOnce(failed);
    await expect(adapter.purchase(buy)).rejects.toBe(failed);
  });

  it('is still reported when the user changed while the store sheet was open', async () => {
    const { a, adapter } = await signedIn();
    storeSdk.purchasePackage.mockImplementationOnce(async () => {
      await a.setCreditUser('user_2');
      return { customerInfo: { nonSubscriptionTransactions: [] } };
    });

    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      productId: 'credits_5',
      source: 'apple',
    });
  });
});

// ---------------------------------------------------------------------------
// The API an app uses: no store named, no platform wired by hand.

const keys = {
  ios: 'appl_ios',
  macos: 'appl_mac',
  android: 'goog_android',
  web: 'rcb_web',
  windows: 'rcb_windows',
};

describe('configureCreditPayments + createCreditAdapter', () => {
  it.each([
    ['ios', 'appl_ios', 'apple'],
    ['macos', 'appl_mac', 'apple'],
    ['android', 'goog_android', 'google'],
  ])('on %s: the store, with that platform’s key', async (os, key, source) => {
    const a = await load(os);
    a.configureCreditPayments({ keys, siteUrl: 'https://example.com' });
    const adapter = a.createCreditAdapter();

    expect(a.hasCreditUser()).toBe(false);
    await a.setCreditUser('user_1', 'ada@example.com');
    expect(storeSdk.configure).toHaveBeenCalledWith({ apiKey: key });
    expect(storeSdk.logIn).toHaveBeenCalledWith('user_1');
    expect(storeSdk.setAttributes).toHaveBeenCalledWith({
      email: 'ada@example.com',
    });
    expect(a.hasCreditUser()).toBe(true);

    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      productId: 'credits_5',
      credits: 5,
      source,
    });
    expect(web.configure).not.toHaveBeenCalled();
    expect(reactNative.Linking.openURL).not.toHaveBeenCalled();

    await a.clearCreditUser();
    expect(storeSdk.logOut).toHaveBeenCalled();
    expect(a.hasCreditUser()).toBe(false);
  });

  it('on the web: Web Billing in the page', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys });
    const adapter = a.createCreditAdapter();

    await adapter.setUserId?.('user_1');
    expect(web.configure).toHaveBeenLastCalledWith({
      apiKey: 'rcb_web',
      appUserId: 'user_1',
    });
    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      transactionId: 'txn_web',
      credits: 5,
      source: 'web',
    });
    expect(client.refreshConsumablesBalance).not.toHaveBeenCalled();
  });

  it('sells nothing, quietly, on a platform without a key', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys: { ios: 'appl_ios' } });
    await a.setCreditUser('user_1');
    expect(a.hasCreditUser()).toBe(false);
    expect(web.configure).not.toHaveBeenCalled();
  });

  describe('on Windows', () => {
    const active = () => {
      for (const [, listener] of reactNative.AppState.addEventListener.mock
        .calls) {
        listener('active');
      }
    };
    const URL_OPENED =
      'https://example.com/zh-hant/checkout?kind=credits&workspace=ws_1&package=pkg_5&offering=credits';

    async function signedIn(options = {}) {
      const a = await load('windows');
      a.configureCreditPayments({ keys, siteUrl: 'https://example.com' });
      const adapter = a.createCreditAdapter({
        language: () => 'zh-Hant',
        workspaceId: () => 'ws_1',
        ...options,
      });
      await adapter.setUserId?.('user_1');
      return { a, adapter };
    }

    it('opens the browser checkout itself; the rejection releases the prepared checkout and is a notice the pages translate', async () => {
      const { adapter } = await signedIn();
      expect(web.configure).toHaveBeenLastCalledWith({
        apiKey: 'rcb_windows',
        appUserId: 'user_1',
      });

      const rejection = await adapter.purchase(buy).catch(error => error);

      expect(reactNative.Linking.openURL).toHaveBeenCalledWith(URL_OPENED);
      expect(web.instance.purchase).not.toHaveBeenCalled();
      // What consumables_client releases the API checkout on.
      expect(rejection.userCancelled).toBe(true);
      expect(rejection).toMatchObject({
        checkoutOpened: true,
        url: URL_OPENED,
        localized: false,
      });

      const {
        creditPurchaseFeedback,
        isCreditCheckoutInBrowser,
        CREDIT_CHECKOUT_OPENED_TEXT,
      } = await import('../src/checkoutNotice');
      expect(isCreditCheckoutInBrowser(rejection)).toBe(true);
      expect(creditPurchaseFeedback(rejection)).toEqual({
        notice: CREDIT_CHECKOUT_OPENED_TEXT,
        error: null,
      });
      expect(
        creditPurchaseFeedback(rejection, { checkoutOpened: 'Im Browser.' })
      ).toEqual({ notice: 'Im Browser.', error: null });
    });

    it('keeps a sentence the host gave the adapter', async () => {
      const { adapter } = await signedIn({
        checkoutOpenedMessage: () => 'Opened (host).',
      });
      const rejection = await adapter.purchase(buy).catch(error => error);
      const { creditPurchaseFeedback } = await import('../src/checkoutNotice');
      expect(
        creditPurchaseFeedback(rejection, { checkoutOpened: 'Im Browser.' })
      ).toEqual({ notice: 'Opened (host).', error: null });
    });

    it('reports a browser that did not open as an error the pages translate, and still releases the checkout', async () => {
      const { adapter } = await signedIn();
      reactNative.Linking.openURL.mockRejectedValueOnce(
        new Error('no browser')
      );
      const rejection = await adapter.purchase(buy).catch(error => error);

      expect(rejection.userCancelled).toBe(true);
      expect(rejection.checkoutOpened).toBe(false);
      const { creditPurchaseFeedback, isCreditCheckoutInBrowser } =
        await import('../src/checkoutNotice');
      expect(isCreditCheckoutInBrowser(rejection)).toBe(false);
      expect(creditPurchaseFeedback(rejection)).toEqual({
        notice: null,
        error: `Could not open the credit store in your browser (${URL_OPENED}).`,
      });
      expect(
        creditPurchaseFeedback(rejection, {
          checkoutOpenFailed: 'Nicht geöffnet: {{url}}',
        }).error
      ).toBe(`Nicht geöffnet: ${URL_OPENED}`);
    });

    it('reads the balance again when the buyer returns from the browser', async () => {
      const { adapter } = await signedIn();
      active();
      expect(client.refreshConsumablesBalance).not.toHaveBeenCalled();

      await adapter.purchase(buy).catch(() => undefined);
      active();
      expect(client.refreshConsumablesBalance).toHaveBeenCalledTimes(1);
    });

    it('refreshes once however often it is configured, and survives a failing refresh', async () => {
      const { a, adapter } = await signedIn();
      a.configureCreditPayments({ keys, siteUrl: 'https://example.com' });
      await adapter.setUserId?.('user_1');
      client.refreshConsumablesBalance.mockRejectedValueOnce(
        new Error('offline')
      );
      await adapter.purchase(buy).catch(() => undefined);
      active();
      active();
      expect(client.refreshConsumablesBalance).toHaveBeenCalledTimes(2);
    });
  });
});

describe("storePurchase: 'strict' where there is no store", () => {
  it('is ignored on the web: Web Billing sells as it always did', async () => {
    const a = await load('web');
    a.configureCreditPayments({ keys });
    const adapter = a.createCreditAdapter({ storePurchase: 'strict' });
    await adapter.setUserId?.('user_1');
    await expect(adapter.purchase(buy)).resolves.toMatchObject({
      transactionId: 'txn_web',
      source: 'web',
    });
  });

  it('is ignored on Windows: the checkout opens in the browser', async () => {
    const a = await load('windows');
    a.configureCreditPayments({ keys, siteUrl: 'https://example.com' });
    const adapter = a.createCreditAdapter({ storePurchase: 'strict' });
    await expect(adapter.purchase(buy)).rejects.toMatchObject({
      userCancelled: true,
      checkoutOpened: true,
    });
  });
});

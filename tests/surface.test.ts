/**
 * The public surface: one package for web and React Native. It is what
 * `consumables_pages` (web) exported, plus what `consumables_pages_rn` had
 * that the web lacked (its adapter functions and the native store bridge),
 * plus the platform-neutral adapter functions.
 */
import { describe, expect, it } from 'vitest';

describe('the public surface', () => {
  it('is every name either package exported, plus the neutral adapter', async () => {
    const surface = await import('../src');
    expect(Object.keys(surface).sort()).toEqual(
      [
        'CreditBalanceBadge',
        'CreditHistoryPage',
        'CreditPaywallDialog',
        'CreditStorePage',
        'ManageCreditCouponsPage',
        'PurchaseHistoryPage',
        'RedeemCreditCouponPage',
        'RevenueCatCreditStore',
        'UsageHistoryPage',
        // Platform-neutral: the SDK is picked from UI_PLATFORM.
        'clearConsumablesUser',
        'configureConsumablesAdapter',
        'createConsumablesAdapter',
        'hasConsumablesUser',
        'setConsumablesUser',
        // @revenuecat/purchases-js.
        'clearConsumablesWebUser',
        'configureConsumablesWebAdapter',
        'createConsumablesWebAdapter',
        'hasConsumablesWebUser',
        'setConsumablesWebUser',
        // react-native-purchases.
        'clearConsumablesRNUser',
        'configureConsumablesRNAdapter',
        'createConsumablesRNAdapter',
        'hasConsumablesRNUser',
        'setConsumablesRNUser',
        // A host whose store SDK is a different module (macOS, Windows).
        'createNativeCreditAdapter',
      ].sort()
    );
  });
});

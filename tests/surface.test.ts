/**
 * The public surface: one package for web and React Native. The per-SDK
 * adapter names (`…ConsumablesRN…`, `…ConsumablesWeb…`, `…Consumables…`,
 * `createNativeCreditAdapter`) were removed in 0.1.9 (plan
 * `sudobility/plans/payments.md`, step 5).
 */
import { describe, expect, it } from 'vitest';

describe('the public surface', () => {
  it('is the pages, the platform-neutral adapter and the checkout route', async () => {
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
        // What an app uses: every platform's key at once, no store named.
        'clearCreditUser',
        'configureCreditPayments',
        'createCreditAdapter',
        'hasCreditUser',
        'setCreditUser',
        // What a refused purchase says (Windows: checkout in the browser).
        'CREDIT_CHECKOUT_OPENED_TEXT',
        'CREDIT_CHECKOUT_OPEN_FAILED_TEXT',
        'creditPurchaseFeedback',
        'isCreditCheckoutInBrowser',
        // The web checkout route.
        'CheckoutRoute',
        'creditCheckoutProps',
        'parseCheckoutUrl',
        'resolveCheckoutTarget',
        'useCheckoutRedirect',
        'useCheckoutRequest',
        // What configurePayments needs for credits to behave as before.
        'CONSUMABLES_PAYMENTS_OPTIONS',
      ].sort()
    );
  });

  it('has none of the removed names', async () => {
    const surface = Object.keys(await import('../src'));
    expect(
      surface.filter(name =>
        /Consumables(RN|Web)?(Adapter|User)$|NativeCredit/.test(name)
      )
    ).toEqual([]);
  });

  it('has a UI-free entry for the adapter and the checkout notice', async () => {
    const adapters = await import('../src/adapters');
    expect(Object.keys(adapters).sort()).toEqual(
      [
        'CONSUMABLES_PAYMENTS_OPTIONS',
        'CREDIT_CHECKOUT_OPENED_TEXT',
        'CREDIT_CHECKOUT_OPEN_FAILED_TEXT',
        'clearCreditUser',
        'configureCreditPayments',
        'createCreditAdapter',
        'creditPurchaseFeedback',
        'hasCreditUser',
        'isCreditCheckoutInBrowser',
        'setCreditUser',
      ].sort()
    );
  });
});

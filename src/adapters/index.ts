/**
 * The RevenueCat adapter: consumables_client's `ConsumablesAdapter`, built
 * on `@sudobility/payments` (`./revenuecat.ts`), which reaches the store of
 * each platform and loads its SDK: the App Store on iOS and macOS, Google
 * Play on Android, RevenueCat Web Billing on the web and Windows.
 *
 *     configureCreditPayments({ keys, siteUrl });
 *     initializeConsumables({ adapter: createCreditAdapter() });
 *
 * This entry (`@sudobility/consumables_pages/adapters`) holds no UI: it is
 * what a test or a host without the pages imports.
 */
import { refreshConsumablesBalance } from '@sudobility/consumables_client';
import { configurePayments, onReturnFromCheckout } from '@sudobility/payments';

import {
  CONSUMABLES_PAYMENTS_OPTIONS,
  type CreditPaymentsConfig,
} from './revenuecat';

export {
  CONSUMABLES_PAYMENTS_OPTIONS,
  createCreditAdapter,
  setCreditUser,
  clearCreditUser,
  hasCreditUser,
  type CreditAdapterOptions,
  type CreditPaymentsConfig,
} from './revenuecat';
// What a refused purchase says (Windows: checkout continues in the browser).
export {
  creditPurchaseFeedback,
  isCreditCheckoutInBrowser,
  CREDIT_CHECKOUT_OPENED_TEXT,
  CREDIT_CHECKOUT_OPEN_FAILED_TEXT,
} from '../checkoutNotice';

let stopRefreshingOnReturn: (() => void) | null = null;

/**
 * Gives RevenueCat every platform's key at once, as credits always
 * configured it (`CONSUMABLES_PAYMENTS_OPTIONS`). Call once at start-up,
 * before `initializeConsumables`. Nothing is loaded until first use.
 *
 * On Windows it also reads the balance again when the buyer comes back
 * from the browser checkout (`refreshConsumablesBalance`), so no app does.
 */
export function configureCreditPayments(config: CreditPaymentsConfig): void {
  configurePayments({
    keys: config.keys,
    ...(config.siteUrl ? { siteUrl: config.siteUrl } : {}),
    ...(config.checkoutReturnWindowMs !== undefined
      ? { checkoutReturnWindowMs: config.checkoutReturnWindowMs }
      : {}),
    ...CONSUMABLES_PAYMENTS_OPTIONS,
  });
  stopRefreshingOnReturn?.();
  // Fires on Windows only.
  stopRefreshingOnReturn = onReturnFromCheckout(() => {
    try {
      void Promise.resolve(refreshConsumablesBalance()).catch(() => undefined);
    } catch {
      // Credits not initialized: nothing to refresh.
    }
  });
}

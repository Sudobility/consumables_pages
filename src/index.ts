/**
 * `@sudobility/consumables_pages`: consumable-credit UI for web and React
 * Native apps from one source, built only from `@sudobility/ui`.
 */
export { CreditStorePage } from './CreditStorePage';
export { RevenueCatCreditStore } from './RevenueCatCreditStore';
export { CreditPaywallDialog } from './CreditPaywallDialog';
export { PurchaseHistoryPage } from './PurchaseHistoryPage';
export { UsageHistoryPage } from './UsageHistoryPage';
export {
  CreditHistoryPage,
  type CreditHistoryPageProps,
} from './CreditHistoryPage';
export { CreditBalanceBadge } from './CreditBalanceBadge';
export {
  RedeemCreditCouponPage,
  ManageCreditCouponsPage,
} from './CreditCouponPages';

export type {
  CreditStorePageProps,
  CreditStorePageLabels,
  CreditStorePageFormatters,
  CreditPaywallDialogProps,
  CreditPaywallDialogLabels,
  PurchaseHistoryPageProps,
  PurchaseHistoryPageLabels,
  PurchaseHistoryPageFormatters,
  UsageHistoryPageProps,
  UsageHistoryPageLabels,
  UsageHistoryPageFormatters,
  CreditBalanceBadgeProps,
} from './types';
export type {
  RedeemCreditCouponPageProps,
  ManageCreditCouponsPageProps,
} from './CreditCouponPages';

export type { RevenueCatCreditStoreProps } from './RevenueCatCreditStore';

export type { ConsumableSource } from '@sudobility/types';

// The RevenueCat adapter (consumables_client's ConsumablesAdapter), built on
// @sudobility/payments:
//   configureCreditPayments({ keys, siteUrl });
//   initializeConsumables({ adapter: createCreditAdapter() });
// The platform decides the store. Also at `@sudobility/consumables_pages/adapters`,
// without the UI.
export {
  // What an app uses.
  configureCreditPayments,
  createCreditAdapter,
  setCreditUser,
  clearCreditUser,
  hasCreditUser,
  type CreditPaymentsConfig,
  type CreditAdapterOptions,
  // What configurePayments needs for credits to behave as they always did.
  CONSUMABLES_PAYMENTS_OPTIONS,
} from './adapters';

// What a refused purchase says (Windows: checkout continues in the browser).
// The pages read it from `purchaseError`; these are for a store of the
// host's own design.
export {
  creditPurchaseFeedback,
  isCreditCheckoutInBrowser,
  CREDIT_CHECKOUT_OPENED_TEXT,
  CREDIT_CHECKOUT_OPEN_FAILED_TEXT,
} from './checkoutNotice';

// The web checkout route (`/<lang>/checkout`), where Windows sends buyers.
export {
  CheckoutRoute,
  useCheckoutRedirect,
  useCheckoutRequest,
  creditCheckoutProps,
  parseCheckoutUrl,
  resolveCheckoutTarget,
  type CheckoutRedirect,
  type CheckoutRedirectOptions,
  type CheckoutRequest,
  type CheckoutTarget,
  type CheckoutTargetOptions,
  type CheckoutUrlInput,
} from './checkout';

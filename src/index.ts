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

// RevenueCat adapters (implement consumables_client's ConsumablesAdapter).
// Inject via initializeConsumables({ adapter: createConsumablesAdapter() }),
// which picks the platform's SDK; the per-SDK functions stay for hosts that
// name one.
export {
  configureConsumablesAdapter,
  createConsumablesAdapter,
  setConsumablesUser,
  clearConsumablesUser,
  hasConsumablesUser,
  configureConsumablesWebAdapter,
  createConsumablesWebAdapter,
  setConsumablesWebUser,
  clearConsumablesWebUser,
  hasConsumablesWebUser,
  configureConsumablesRNAdapter,
  createConsumablesRNAdapter,
  setConsumablesRNUser,
  clearConsumablesRNUser,
  hasConsumablesRNUser,
  createNativeCreditAdapter,
  type NativeCreditStoreOptions,
  type RevenueCatNativeStore,
} from './adapters';

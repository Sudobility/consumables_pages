/**
 * @fileoverview Type definitions for all consumables page components.
 * Defines Labels, Formatters, and Props interfaces for CreditStorePage,
 * PurchaseHistoryPage, UsageHistoryPage, and CreditBalanceBadge.
 * All user-facing strings are defined via Labels for i18n support.
 */

import type { CreditPackage } from '@sudobility/consumables_client';
import type {
  ConsumablePurchaseRecord,
  ConsumableSource,
  ConsumableUsageRecord,
} from '@sudobility/types';
import type { ReactNode } from 'react';

// === CreditStorePage ===

/** Localizable label strings for the CreditStorePage component. */
export interface CreditStorePageLabels {
  title: string;
  currentBalanceLabel: string;
  creditsUnit: string;
  purchaseButton: string;
  purchasingButton: string;
  noProducts: string;
  errorTitle: string;
  loginRequired: string;
  loginButton?: string;
  /**
   * Windows: the notice shown once the checkout was opened in the browser
   * (`purchaseError`). Defaults to English (`CREDIT_CHECKOUT_OPENED_TEXT`).
   */
  checkoutOpened?: string;
  /**
   * Windows: the error shown when the browser could not be opened;
   * `{{url}}` is replaced with the address. Defaults to English
   * (`CREDIT_CHECKOUT_OPEN_FAILED_TEXT`).
   */
  checkoutOpenFailed?: string;
}

/** Formatting functions for the CreditStorePage component. */
export interface CreditStorePageFormatters {
  formatCredits: (count: number) => string;
  getPackageDescription?: (packageId: string) => string;
}

/** Props for the CreditStorePage component. */
export interface CreditStorePageProps {
  isAuthenticated: boolean;
  balance: number | null;
  packages: CreditPackage[];
  isLoading: boolean;
  isPurchasing: boolean;
  error: string | null;
  /**
   * Something the buyer should know that is not a failure, shown as a
   * neutral notice above the packages: for instance that checkout continues
   * in the browser (React Native Windows, where the app opens the web
   * store). Already localized by the host. Hosts that sell in place (the
   * web, the platform stores) leave it out.
   */
  notice?: string | null;
  /**
   * What the last purchase was refused with: `usePurchaseCredits().error`,
   * as it is. The page says it: as a notice when the checkout went on in
   * the browser (Windows; `labels.checkoutOpened`), under the error title
   * otherwise. Shown before `error`; `notice`, when given, wins over its
   * notice. A host that passes it leaves the purchase error out of `error`.
   */
  purchaseError?: unknown;
  /**
   * If set, the card of this package is outlined (the web checkout route:
   * `creditCheckoutProps`). It is the store's package id (`storePackageId`)
   * or the page's `packageId`. Nothing is bought until the buyer presses
   * its button.
   */
  initialPackageId?: string;
  /** The offering `initialPackageId` belongs to, when several hold it. */
  initialOfferingId?: string;
  onPurchase: (packageId: string) => Promise<void>;
  onLoginClick: () => void;
  labels: CreditStorePageLabels;
  formatters: CreditStorePageFormatters;
  className?: string;
}

// === CreditPaywallDialog ===

/** Localizable label strings for the CreditPaywallDialog component. */
export interface CreditPaywallDialogLabels extends CreditStorePageLabels {
  /** The dialog's heading: why it appeared, not what it contains. */
  paywallTitle: string;
  /** A sentence under the heading, explaining what was refused. */
  paywallMessage?: string;
  /** Accessible name for the close control. */
  closeLabel: string;
}

/** Props for the CreditPaywallDialog component. */
export interface CreditPaywallDialogProps extends Omit<
  CreditStorePageProps,
  'labels' | 'className'
> {
  isOpen: boolean;
  onClose: () => void;
  labels: CreditPaywallDialogLabels;
  className?: string;
}

// === PurchaseHistoryPage ===

/** Localizable label strings for the PurchaseHistoryPage component. */
export interface PurchaseHistoryPageLabels {
  title: string;
  columnDate: string;
  columnCredits: string;
  columnSource: string;
  columnProduct: string;
  columnAmount: string;
  noRecords: string;
  loadMore: string;
}

/** Formatting functions for the PurchaseHistoryPage component. */
export interface PurchaseHistoryPageFormatters {
  formatDate: (dateStr: string) => string;
  formatAmount: (cents: number, currency: string) => string;
  formatSource: (source: ConsumableSource) => string;
}

/** Props for the PurchaseHistoryPage component. */
export interface PurchaseHistoryPageProps {
  purchases: ConsumablePurchaseRecord[];
  isLoading: boolean;
  error: string | null;
  onLoadMore?: () => void;
  hasMore?: boolean;
  labels: PurchaseHistoryPageLabels;
  formatters: PurchaseHistoryPageFormatters;
  className?: string;
  /** Optional custom component to render when the purchase list is empty. */
  emptyStateComponent?: ReactNode;
}

// === UsageHistoryPage ===

/** Localizable label strings for the UsageHistoryPage component. */
export interface UsageHistoryPageLabels {
  title: string;
  columnDate: string;
  columnFilename: string;
  /**
   * Header for the credits-spent column.
   *
   * Opt-in: the column is rendered only when this is set, so a product that
   * spends exactly one credit per use gains no empty column on upgrade.
   */
  columnCredits?: string;
  noRecords: string;
  loadMore: string;
}

/** Formatting functions for the UsageHistoryPage component. */
export interface UsageHistoryPageFormatters {
  formatDate: (dateStr: string) => string;
}

/** Props for the UsageHistoryPage component. */
export interface UsageHistoryPageProps {
  usages: ConsumableUsageRecord[];
  isLoading: boolean;
  error: string | null;
  onLoadMore?: () => void;
  hasMore?: boolean;
  labels: UsageHistoryPageLabels;
  formatters: UsageHistoryPageFormatters;
  className?: string;
  /** Optional custom component to render when the usage list is empty. */
  emptyStateComponent?: ReactNode;
}

// === CreditBalanceBadge ===

/** Props for the CreditBalanceBadge component. */
export interface CreditBalanceBadgeProps {
  balance: number | null;
  isLoading: boolean;
  onClick?: () => void;
  className?: string;
}

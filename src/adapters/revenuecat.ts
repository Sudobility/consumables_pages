/**
 * The RevenueCat adapter: consumables_client's `ConsumablesAdapter`, written
 * on `@sudobility/payments`.
 *
 * `@sudobility/payments` reaches the store and loads its SDK: Apple in-app
 * purchase on iOS and macOS, Google Play on Android, RevenueCat Web Billing
 * on the web and Windows. The platform decides; this file maps the
 * library's types to `ConsumablesAdapter` and keeps what is the credit
 * stack's own: reading `credits` from the product metadata, refusing a web
 * purchase the store has not confirmed, the transaction a store purchase
 * reports. Preparing and confirming the purchase on the API stays in
 * `consumables_client`. No SDK is named here.
 */
import {
  clearPaymentUser,
  getOfferings,
  hasPaymentUser,
  isPaymentsConfigured,
  isPaymentsError,
  purchase,
  setPaymentUser,
  usesNativeIap,
  type PaymentKeys,
  type PaymentPackage,
  type PaymentsConfig,
  type PurchaseOutcome,
} from '@sudobility/payments';
import type {
  ConsumablePurchaseParams,
  ConsumablePurchaseResult,
  ConsumablesAdapter,
  CreditPackage,
} from '@sudobility/consumables_client';

/**
 * What `configurePayments` needs beside the keys for credits to behave as
 * this package's own adapters always did (`@sudobility/payments`
 * `docs/mapping.md`, "Differences"): on the stores the SDK is configured
 * without a user and the buyer is logged in, the email is a customer
 * attribute, and a `logOut` that fails stops the next sign-in; on Web
 * Billing the catalog is read as a new anonymous id, and a sign-in that a
 * later one overtook is dropped.
 */
export const CONSUMABLES_PAYMENTS_OPTIONS = {
  storeSignIn: 'login',
  storeEmail: 'attribute',
  storeLogOutFailure: 'fail',
  webAnonymousUser: 'unique',
  webSupersededSignIn: 'drop',
} as const satisfies Omit<PaymentsConfig, 'keys'>;

/** What `configureCreditPayments` takes. */
export interface CreditPaymentsConfig {
  /**
   * RevenueCat public keys, one per platform the app ships; the payment
   * library uses the one for the running platform. A platform without a
   * key sells nothing (see `isPaymentsConfigured`).
   */
  keys: PaymentKeys;
  /**
   * The web app's address (`https://example.com`). Windows opens its
   * checkout there (`<siteUrl>/<lang>/checkout?kind=credits&…`); unused
   * elsewhere.
   */
  siteUrl?: string;
  /** Windows: how long a return from the browser still refreshes (30 min). */
  checkoutReturnWindowMs?: number;
}

/** Options for `createCreditAdapter`. */
export interface CreditAdapterOptions {
  /** Windows: the language of the web checkout route ("en", "zh-hant"). */
  language?: () => string | undefined;
  /** Windows: the workspace the credits are for, passed in the URL. */
  workspaceId?: () => string | undefined;
  /**
   * Windows: the notice shown once the checkout was opened in the browser,
   * already localized.
   */
  checkoutOpenedMessage?: () => string;
  /** Windows: the error shown when the browser could not be opened. */
  checkoutOpenFailedMessage?: (url: string) => string;
  /**
   * How a purchase in the platform's own store (iOS, Android, macOS) is
   * held to what was asked. Ignored on Web Billing (the web, Windows).
   *
   * - `'lenient'` (default), as this package always sold: the package is
   *   looked for in the offering named and then in every offering, the
   *   buyer is not checked, and the purchase is reported by the customer's
   *   last non-subscription transaction (else a made-up `rn_<time>` id).
   * - `'strict'`, for an API that confirms a checkout by the store's own
   *   transaction: the package is bought from the offering named or not at
   *   all ("This credit package is no longer available."); the buyer is
   *   the user last given to `setUserId`, before and after the store sheet
   *   ("Sign in again before purchasing credits.", "The purchasing account
   *   changed."); the purchase is reported by the transaction the store
   *   returned for it, and refused while there is none or it is for
   *   another product ("The store has not confirmed this purchase yet.");
   *   a cancel is always marked `userCancelled: true`.
   */
  storePurchase?: 'lenient' | 'strict';
}

/** How the platform sells: its own store, or RevenueCat Web Billing. */
type Family = 'rn' | 'web';

/** The one this platform has: the store on iOS, Android and macOS. */
const platformFamily = (): Family => (usesNativeIap() ? 'rn' : 'web');

/** A sign-in under way (a second call for the same user returns at once). */
let pendingUser: string | null = null;

/**
 * What the former adapters rejected with: the SDK's own error rather than
 * the library's wrapper around it, and their own words for a missing web
 * SDK.
 */
function creditError(error: unknown): unknown {
  if (!isPaymentsError(error)) return error;
  if (error.code === 'purchase-failed' || error.code === 'store-error') {
    return error.cause;
  }
  if (error.code === 'sdk-unavailable' && platformFamily() === 'web') {
    return new Error(
      error.message.replace(/ not available:[\s\S]*$/, ' is not installed')
    );
  }
  return error;
}

// ---------------------------------------------------------------------------
// Mapping @sudobility/payments to ConsumablesAdapter

/** Credits are what is sold: read here, not in the library. */
function creditsOf(pkg: PaymentPackage): number {
  const credits = pkg.product.metadata?.credits;
  return typeof credits === 'number' ? credits : 0;
}

function toCreditPackage(pkg: PaymentPackage): CreditPackage {
  return {
    packageId: pkg.identifier,
    productId: pkg.product.identifier,
    title: pkg.product.title,
    description: pkg.product.description,
    credits: creditsOf(pkg),
    price: pkg.product.price,
    priceString: pkg.product.priceString,
    currencyCode: pkg.product.currencyCode,
  };
}

/** Makes this user the platform's RevenueCat app user (on sign-in). */
export async function setCreditUser(
  userId: string,
  email?: string
): Promise<void> {
  // Without a key a user is ignored.
  if (!isPaymentsConfigured()) return;
  if (pendingUser === userId) return;

  pendingUser = userId;
  try {
    await setPaymentUser(userId, email);
  } catch (error) {
    throw creditError(error);
  } finally {
    if (pendingUser === userId) pendingUser = null;
  }
}

/** Forgets the platform's RevenueCat app user (on sign-out). */
export async function clearCreditUser(): Promise<void> {
  pendingUser = null;
  // On Web Billing the library forgets the user before it first awaits.
  if (platformFamily() === 'web') void clearPaymentUser();
  else await clearPaymentUser();
}

/** Whether the platform's RevenueCat SDK is signed in as a user. */
export function hasCreditUser(): boolean {
  return hasPaymentUser();
}

/** What a strict store purchase is refused with. */
const NOT_CONFIRMED = 'The store has not confirmed this purchase yet.';
const SIGN_IN_AGAIN = 'Sign in again before purchasing credits.';

/**
 * A strict store purchase's failure: the store's own error rather than the
 * library's wrapper, and the credit stack's words for a package or a buyer
 * that is gone.
 */
function strictPurchaseError(error: unknown): unknown {
  if (!isPaymentsError(error)) return error;
  switch (error.code) {
    case 'package-not-found':
      return new Error('This credit package is no longer available.');
    case 'no-user':
      return new Error(SIGN_IN_AGAIN);
    case 'purchase-failed':
    case 'store-error':
      return error.cause ?? error;
    default:
      // `user-changed` keeps its own words: "The purchasing account changed."
      return error;
  }
}

/**
 * What the store threw when the buyer closed its sheet, always marked
 * `userCancelled` so that `consumables_client` releases the checkout it
 * prepared on the API.
 */
function markedCancel(cause: unknown): unknown {
  if (typeof cause === 'object' && cause !== null) {
    if ((cause as { userCancelled?: unknown }).userCancelled === true) {
      return cause;
    }
    try {
      return Object.assign(cause, { userCancelled: true });
    } catch {
      // A frozen error: a marked one in its place, below.
    }
  }
  return Object.assign(new Error('Purchase cancelled.'), {
    userCancelled: true,
    code: 'purchase_cancelled',
    cause,
  });
}

/**
 * The adapter for `initializeConsumables({ adapter })`: the platform's
 * store (the App Store on iOS and macOS, Google Play on Android, RevenueCat
 * Web Billing on the web and Windows).
 *
 * On Windows `purchase` opens the web checkout in the browser and rejects
 * with an error marked `userCancelled` (so `consumables_client` releases
 * the checkout it prepared on the API) and `checkoutOpened`; hand
 * `usePurchaseCredits().error` to the pages as `purchaseError` and they
 * show it as a notice in the host's language (`labels.checkoutOpened`).
 */
export function createCreditAdapter(
  options: CreditAdapterOptions = {}
): ConsumablesAdapter {
  const family = platformFamily();
  const tag = family === 'rn' ? '[consumables-rn]' : '[consumables-web]';
  const strict = family === 'rn' && options.storePurchase === 'strict';
  /** The user last given to `setUserId` (a strict purchase is theirs). */
  let requestedUser: string | undefined;

  /** A store purchase held to the offering, the buyer and the transaction. */
  async function purchaseStrictly(
    params: ConsumablePurchaseParams
  ): Promise<ConsumablePurchaseResult> {
    const userId = requestedUser;
    if (!userId) throw new Error(SIGN_IN_AGAIN);
    let outcome: PurchaseOutcome;
    try {
      outcome = await purchase({
        kind: 'credits',
        packageId: params.packageId,
        offeringId: params.offeringId,
        offeringLookup: 'exact',
        userChangeCheck: 'before-and-after',
      });
    } catch (error) {
      throw strictPurchaseError(error);
    }
    if (outcome.status === 'cancelled') throw markedCancel(outcome.cause);
    if (outcome.status !== 'completed') throw new Error(NOT_CONFIRMED);
    const { product } = outcome.package;
    const transactionId = outcome.transaction?.transactionId;
    if (!transactionId || outcome.productId !== product.identifier) {
      throw new Error(NOT_CONFIRMED);
    }
    if (requestedUser !== userId) {
      throw new Error('The purchasing account changed.');
    }
    return {
      transactionId,
      productId: product.identifier,
      credits: creditsOf(outcome.package),
      priceCents: Math.round(product.price * 100),
      currency: product.currencyCode,
      source: outcome.store,
    };
  }

  return {
    async setUserId(userId: string | undefined, email?: string): Promise<void> {
      requestedUser = userId;
      if (userId) await setCreditUser(userId, email);
      else await clearCreditUser();
    },

    async getOfferings() {
      try {
        const offerings = await getOfferings();
        const all: Record<
          string,
          {
            identifier: string;
            metadata: Record<string, unknown> | null;
            packages: CreditPackage[];
          }
        > = {};
        for (const [key, offering] of Object.entries(offerings.all)) {
          all[key] = {
            identifier: offering.identifier,
            metadata: offering.metadata,
            packages: offering.availablePackages.map(toCreditPackage),
          };
        }
        return { all };
      } catch (caught) {
        const error = creditError(caught);
        console.error(`${tag} Failed to get offerings:`, error);
        throw error instanceof Error
          ? error
          : new Error('Unable to load RevenueCat offerings');
      }
    },

    async purchase(
      params: ConsumablePurchaseParams
    ): Promise<ConsumablePurchaseResult> {
      if (strict) return purchaseStrictly(params);
      let outcome;
      try {
        outcome = await purchase({
          kind: 'credits',
          packageId: params.packageId,
          offeringId: params.offeringId,
          // In the offering named when it exists, else in every offering.
          offeringLookup: 'known',
          // The web adapter checked the buyer before the checkout only; the
          // store adapter did not check.
          userChangeCheck: family === 'web' ? 'before' : 'none',
          language: options.language?.(),
          workspaceId: options.workspaceId?.(),
        });
      } catch (error) {
        if (isPaymentsError(error) && error.code === 'browser-open-failed') {
          // Nothing was bought here: `userCancelled` has consumables_client
          // release the checkout it prepared on the API.
          const message = options.checkoutOpenFailedMessage?.(error.url ?? '');
          throw Object.assign(new Error(message ?? error.message), {
            userCancelled: true as const,
            checkoutOpened: false as const,
            checkoutOpenFailed: true as const,
            url: error.url ?? '',
            // False: the pages say it in the host's language
            // (`labels.checkoutOpenFailed`).
            localized: message !== undefined,
          });
        }
        throw creditError(error);
      }

      if (outcome.status === 'continues-in-browser') {
        // Windows: the web app prepares its own checkout. The host shows the
        // message as a notice (`checkoutOpened`), not as an error.
        const message = options.checkoutOpenedMessage?.();
        throw Object.assign(
          new Error(message ?? 'Checkout opened in your browser.'),
          {
            userCancelled: true as const,
            checkoutOpened: true as const,
            url: outcome.url,
            // False: the pages say it in the host's language
            // (`labels.checkoutOpened`).
            localized: message !== undefined,
          }
        );
      }
      if (outcome.status === 'cancelled') {
        const { cause } = outcome;
        // The store SDK's own error says it was cancelled (`userCancelled`);
        // the web SDK's does not, so it is marked.
        if (family === 'rn' && cause !== undefined) throw cause;
        throw Object.assign(
          new Error(
            cause instanceof Error ? cause.message : 'Purchase cancelled.'
          ),
          { userCancelled: true }
        );
      }

      const { product } = outcome.package;
      const credits = creditsOf(outcome.package);

      if (outcome.store === 'web') {
        // The API confirms the purchase by the store's transaction id.
        const transactionId = outcome.transaction?.transactionId;
        if (!transactionId || outcome.productId !== product.identifier) {
          throw new Error(
            'The store has not confirmed this credit purchase yet.'
          );
        }
        return {
          transactionId,
          productId: product.identifier,
          credits,
          priceCents: product.priceMicros
            ? Math.round(product.priceMicros / 10_000)
            : 0,
          currency: product.currencyCode,
          source: 'web',
        };
      }

      const earlier = outcome.customerInfo.nonSubscriptionTransactions;
      const transactionId =
        earlier[earlier.length - 1]?.transactionId || `rn_${Date.now()}`;
      return {
        transactionId,
        productId: product.identifier,
        credits,
        priceCents: Math.round(product.price * 100),
        currency: product.currencyCode,
        // The App Store bills on iOS and macOS alike.
        source: outcome.store,
      };
    },
  };
}

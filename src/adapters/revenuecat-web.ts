/**
 * RevenueCat Web Adapter for Consumables
 *
 * Wraps @revenuecat/purchases-js for consumable credit purchases.
 * Lazy loads the SDK to minimize bundle size.
 *
 * This is the WEB implementation of consumables_client's `ConsumablesAdapter`
 * seam. It lives here (not in consumables_client) so the platform-agnostic
 * business logic never depends on a platform SDK. Inject it via
 * `initializeConsumables({ adapter: createConsumablesWebAdapter() })`.
 */

import type {
  ConsumablePurchaseParams,
  ConsumablePurchaseResult,
  ConsumablesAdapter,
  CreditPackage,
  ProductMetadata,
} from '@sudobility/consumables_client';

type Purchases = import('@revenuecat/purchases-js').Purchases;
type Package = import('@revenuecat/purchases-js').Package;

let purchasesInstance: Purchases | null = null;
let currentUserId: string | null = null;
let apiKey: string | null = null;
let pendingUserSetup: string | null = null;

let requestedUserId: string | null = null;

/**
 * Loads `@revenuecat/purchases-js`, an optional peer. The import sits directly
 * in a `try` block so that Metro, bundling this module into a React Native app
 * that does not install the web SDK, treats it as an optional dependency
 * instead of failing the bundle.
 */
async function loadSdk(): Promise<typeof import('@revenuecat/purchases-js')> {
  try {
    return await import('@revenuecat/purchases-js');
  } catch {
    throw new Error('@revenuecat/purchases-js is not installed');
  }
}

/** Configure the web adapter with RevenueCat API key. */
export function configureConsumablesWebAdapter(revenueCatApiKey: string): void {
  apiKey = revenueCatApiKey;
}

async function ensureInitialized(requireUser = false): Promise<Purchases> {
  if (!apiKey) throw new Error('RevenueCat not configured');
  if (requireUser && (!currentUserId || currentUserId !== requestedUserId)) {
    throw new Error('RevenueCat user not set');
  }

  if (!purchasesInstance) {
    const SDK = await loadSdk();
    purchasesInstance ??= SDK.Purchases.configure({
      apiKey,
      appUserId:
        currentUserId ?? SDK.Purchases.generateRevenueCatAnonymousAppUserId(),
    });
  }
  return purchasesInstance;
}

/** Set the current user for RevenueCat. */
export async function setConsumablesWebUser(
  userId: string,
  email?: string
): Promise<void> {
  if (!apiKey) return;
  requestedUserId = userId;
  if (currentUserId === userId && purchasesInstance) return;
  if (pendingUserSetup === userId) return;

  pendingUserSetup = userId;
  try {
    const SDK = await loadSdk();
    if (requestedUserId !== userId) return;
    if (purchasesInstance) purchasesInstance.close();
    purchasesInstance = SDK.Purchases.configure({
      apiKey,
      appUserId: userId,
    });
    currentUserId = userId;
    if (email) {
      try {
        await purchasesInstance.setAttributes({ email });
      } catch {
        // Ignore attribute errors
      }
    }
  } finally {
    if (pendingUserSetup === userId) pendingUserSetup = null;
  }
}

/** Clear the current user (on logout). */
export function clearConsumablesWebUser(): void {
  requestedUserId = null;
  pendingUserSetup = null;
  if (purchasesInstance) {
    purchasesInstance.close();
    purchasesInstance = null;
  }
  currentUserId = null;
}

/** Check if a user is configured. */
export function hasConsumablesWebUser(): boolean {
  return currentUserId !== null && purchasesInstance !== null;
}

function convertPackage(pkg: Package): CreditPackage {
  const product = pkg.rcBillingProduct;
  const metadata = ((product as unknown as Record<string, unknown>).metadata ||
    {}) as ProductMetadata;
  const credits = typeof metadata.credits === 'number' ? metadata.credits : 0;

  return {
    packageId: pkg.identifier,
    productId: product.identifier,
    title: product.title,
    description: product.description || null,
    credits,
    price: product.currentPrice?.amountMicros
      ? product.currentPrice.amountMicros / 1_000_000
      : 0,
    priceString: product.currentPrice?.formattedPrice || '$0',
    currencyCode: product.currentPrice?.currency || 'USD',
  };
}

/** Create the consumables adapter for web. */
export function createConsumablesWebAdapter(): ConsumablesAdapter {
  return {
    async setUserId(userId: string | undefined, email?: string): Promise<void> {
      if (userId) {
        await setConsumablesWebUser(userId, email);
      } else {
        clearConsumablesWebUser();
      }
    },

    async getOfferings() {
      try {
        const purchases = await ensureInitialized(false);
        const offerings = await purchases.getOfferings();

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
            metadata: (offering.metadata as Record<string, unknown>) || null,
            packages: offering.availablePackages.map(convertPackage),
          };
        }

        return { all };
      } catch (error) {
        console.error('[consumables-web] Failed to get offerings:', error);
        throw error instanceof Error
          ? error
          : new Error('Unable to load RevenueCat offerings');
      }
    },

    async purchase(
      params: ConsumablePurchaseParams
    ): Promise<ConsumablePurchaseResult> {
      const purchases = await ensureInitialized(true);
      const offerings = await purchases.getOfferings();

      let packageToPurchase: Package | undefined;
      const selectedOffering = offerings.all[params.offeringId];
      for (const offering of selectedOffering
        ? [selectedOffering]
        : Object.values(offerings.all)) {
        packageToPurchase = offering.availablePackages.find(
          pkg => pkg.identifier === params.packageId
        );
        if (packageToPurchase) break;
      }

      if (!packageToPurchase) {
        throw new Error(`Package not found: ${params.packageId}`);
      }

      const { ErrorCode, PurchasesError } = await loadSdk();
      if (
        purchases !== purchasesInstance ||
        !currentUserId ||
        currentUserId !== requestedUserId
      ) {
        throw new Error('The purchasing account changed.');
      }
      const result = await purchases
        .purchase({ rcPackage: packageToPurchase })
        .catch((error: unknown) => {
          if (
            error instanceof PurchasesError &&
            error.errorCode === ErrorCode.UserCancelledError
          ) {
            throw Object.assign(new Error(error.message), {
              userCancelled: true,
            });
          }
          throw error;
        });

      const product = packageToPurchase.rcBillingProduct;
      const metadata = ((product as unknown as Record<string, unknown>)
        .metadata || {}) as ProductMetadata;
      const credits =
        typeof metadata.credits === 'number' ? metadata.credits : 0;

      const transaction = result.storeTransaction;
      if (
        !transaction?.storeTransactionId ||
        transaction.productIdentifier !== product.identifier
      ) {
        throw new Error(
          'The store has not confirmed this credit purchase yet.'
        );
      }
      const transactionId = transaction.storeTransactionId;

      return {
        transactionId,
        productId: product.identifier,
        credits,
        priceCents: product.currentPrice?.amountMicros
          ? Math.round(product.currentPrice.amountMicros / 10_000)
          : 0,
        currency: product.currentPrice?.currency || 'USD',
        source: 'web',
      };
    },
  };
}

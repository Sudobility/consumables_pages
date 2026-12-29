/**
 * The RevenueCat adapters: implementations of consumables_client's
 * `ConsumablesAdapter` seam, one per SDK.
 *
 * - `revenuecat-web.ts` wraps `@revenuecat/purchases-js` (web);
 * - `revenuecat-rn.ts` wraps `react-native-purchases` (iOS, Android, and a
 *   host that bridges a different store module through
 *   `createNativeCreditAdapter`).
 *
 * Both SDKs are optional peers and are loaded lazily, so an app installs only
 * the one its platform uses. The platform-neutral functions below pick the
 * SDK from `UI_PLATFORM`; inject with
 * `initializeConsumables({ adapter: createConsumablesAdapter() })`.
 */
import { UI_PLATFORM } from '@sudobility/ui';
import type { ConsumablesAdapter } from '@sudobility/consumables_client';

import {
  clearConsumablesWebUser,
  configureConsumablesWebAdapter,
  createConsumablesWebAdapter,
  hasConsumablesWebUser,
  setConsumablesWebUser,
} from './revenuecat-web';
import {
  clearConsumablesRNUser,
  configureConsumablesRNAdapter,
  createConsumablesRNAdapter,
  hasConsumablesRNUser,
  setConsumablesRNUser,
} from './revenuecat-rn';

export {
  clearConsumablesWebUser,
  configureConsumablesWebAdapter,
  createConsumablesWebAdapter,
  hasConsumablesWebUser,
  setConsumablesWebUser,
};
export {
  clearConsumablesRNUser,
  configureConsumablesRNAdapter,
  createConsumablesRNAdapter,
  hasConsumablesRNUser,
  setConsumablesRNUser,
};
export {
  createNativeCreditAdapter,
  type NativeCreditStoreOptions,
  type RevenueCatNativeStore,
} from './revenuecat-rn';

const isWeb = () => UI_PLATFORM === 'web';

/** Gives the platform's RevenueCat adapter its API key. */
export function configureConsumablesAdapter(revenueCatApiKey: string): void {
  if (isWeb()) configureConsumablesWebAdapter(revenueCatApiKey);
  else configureConsumablesRNAdapter(revenueCatApiKey);
}

/** The platform's RevenueCat adapter: purchases-js on web, react-native-purchases elsewhere. */
export function createConsumablesAdapter(): ConsumablesAdapter {
  return isWeb() ? createConsumablesWebAdapter() : createConsumablesRNAdapter();
}

/** Signs the platform's RevenueCat SDK in as this user. */
export function setConsumablesUser(
  userId: string,
  email?: string
): Promise<void> {
  return isWeb()
    ? setConsumablesWebUser(userId, email)
    : setConsumablesRNUser(userId, email);
}

/** Signs the platform's RevenueCat SDK out (on sign-out). */
export async function clearConsumablesUser(): Promise<void> {
  if (isWeb()) clearConsumablesWebUser();
  else await clearConsumablesRNUser();
}

/** Whether the platform's RevenueCat SDK is signed in as a user. */
export function hasConsumablesUser(): boolean {
  return isWeb() ? hasConsumablesWebUser() : hasConsumablesRNUser();
}

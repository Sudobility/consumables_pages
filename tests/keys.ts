/**
 * The same RevenueCat key for every platform, for tests that run one file
 * as several platforms: `configureCreditPayments({ keys: keysFor('rc') })`.
 */
export const keysFor = (key: string) => ({
  ios: key,
  android: key,
  macos: key,
  web: key,
  windows: key,
});

/**
 * Loader for `react-native-purchases`, native build (iOS, Android, macOS,
 * Windows), picked by Metro over `purchases-sdk.ts`. The module is an optional
 * peer, so the bare `require` throws where it is not installed.
 */

/** CommonJS `require`, which Metro provides. */
declare const require: (id: string) => unknown;

/** The `react-native-purchases` module; throws where it is not installed. */
export function requireRNPurchases(): unknown {
  return require('react-native-purchases');
}

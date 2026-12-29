/**
 * Loader for `react-native-purchases`, web build: browsers have no store SDK,
 * so it always reports the module missing. The native build
 * (`purchases-sdk.native.ts`, picked by Metro) requires it.
 *
 * The `require` stays out of this file on purpose: web bundlers (Vite's
 * dependency optimizer, esbuild) follow a literal `require`, and web apps often
 * have react-native-purchases installed as an unmet optional peer, which they
 * then fail to parse.
 */

/** The `react-native-purchases` module; throws where it is not installed. */
export function requireRNPurchases(): unknown {
  throw new Error("Cannot find module 'react-native-purchases'");
}

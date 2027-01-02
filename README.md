# @sudobility/consumables_pages

UI for the consumable-credits system — a credit store, a paywall dialog,
purchase/usage history, coupon pages and a balance badge — and the RevenueCat
adapters, for **web and React Native apps alike**: one source, built only from
`@sudobility/ui/components`, which resolves to `@sudobility/components` on web
and `@sudobility/components-rn` on React Native. Every color is one of the
theme's semantic classes, so the pages follow the app's theme and dark mode.
It replaces `@sudobility/consumables_pages_rn`.

Published to **GitHub Packages** (`@sudobility:registry=https://npm.pkg.github.com`).

Peers: `react`, `@sudobility/ui`, `@sudobility/consumables_client`,
`@sudobility/payments`, `@sudobility/types`, plus what `@sudobility/ui/components` needs on the
platform (`@sudobility/components` and `@sudobility/design` on web;
`@sudobility/components-rn`, `react-native` and `nativewind` on React Native).
The purchase SDK is an optional peer that `@sudobility/payments` loads:
`@revenuecat/purchases-js` on web and Windows, `react-native-purchases` on
iOS, Android and macOS.

## Setup

Add the package to Tailwind's `content` so its classes are generated:

```js
// web
'./node_modules/@sudobility/consumables_pages/dist/**/*.js',
// React Native (NativeWind)
'./node_modules/@sudobility/consumables_pages/{src,dist}/**/*.{js,ts,tsx}',
```

Initialize `consumables_client` with the platform's RevenueCat adapter:

```ts
import { initializeConsumables } from '@sudobility/consumables_client';
import {
  configureCreditPayments,
  createCreditAdapter,
  setCreditUser,
  clearCreditUser,
} from '@sudobility/consumables_pages';

// Once, at start-up. Every platform's key at once; this platform's is used.
configureCreditPayments({
  keys: { ios, macos, android, web, windows },
  siteUrl: 'https://example.com', // Windows opens its checkout here
});
initializeConsumables({
  apiClient,
  adapter: createCreditAdapter({
    language: () => i18n.language, // Windows: the checkout route's language
    workspaceId: () => currentWorkspaceId, // Windows: passed in the URL
  }),
});
// on sign-in / sign-out
await setCreditUser(user.uid, user.email);
await clearCreditUser();
```

The adapter is built on `@sudobility/payments`, which decides the store
from the platform: the App Store on iOS and macOS, Google Play on Android,
RevenueCat Web Billing on the web and Windows. An app names no store and
has no per-platform file for this.

**Windows.** The adapter's `purchase` opens
`<siteUrl>/<lang>/checkout?kind=credits&workspace=…&package=…&offering=…`
in the browser and rejects with an error marked `userCancelled` (so
`consumables_client` releases the checkout it prepared on the API) and
`checkoutOpened`. Hand the purchase error to the store and it says it as a
notice, not as an error:

```tsx
const purchase = usePurchaseCredits();
<CreditStorePage
  purchaseError={purchase.error}
  error={balance.error?.message ?? products.error?.message ?? null}
  labels={{ ...labels, checkoutOpened: t('…'), checkoutOpenFailed: t('…') }}
  …
/>
```

`labels.checkoutOpened` and `labels.checkoutOpenFailed` (`{{url}}` is the
address) default to English. `RevenueCatCreditStore` does this itself;
`CreditPaywallDialog` takes the same props; a store of the app's own
design calls `creditPurchaseFeedback(error, labels)`. When the app is
active again within 30 minutes `configureCreditPayments` calls
`refreshConsumablesBalance()`. No app code is involved.

**The web checkout route.** A web app serves `/<lang>/checkout`:

```tsx
<Route path="checkout" element={
  <CheckoutRoute location={location} creditsPath="credits"
    navigate={path => navigate(path, { replace: true })}
    onWorkspace={id => selectWorkspace(id)} />
} />

// on the store page
const request = useCheckoutRequest(location);
<CreditStorePage {...props} {...creditCheckoutProps(request)} />
```

`CheckoutRoute` sends the buyer to `/<lang>/<creditsPath>?kind=credits&package=…`
(`subscriptionPath` for an app that also sells a subscription; `enabled`,
`fallbackPath`); the store outlines that package (`initialPackageId`,
`initialOfferingId`). Nothing is bought by arriving. Sign-in and workspace
switching stay with the app.

Without a `language` prop the route takes it from the URL: the segment before
`/checkout`, else the first path segment, else `en`.

**A store purchase held to what was asked.**
`createCreditAdapter({ storePurchase: 'strict' })` is for an API that
confirms a checkout by the store's own transaction (iOS, Android, macOS;
ignored on Web Billing): the package is bought from the offering named or
not at all ("This credit package is no longer available."), the buyer is
the user last given to `setUserId`, before and after the store sheet ("Sign
in again before purchasing credits.", "The purchasing account changed."),
the purchase is reported by the transaction the store returned for it and
refused without one or for another product ("The store has not confirmed
this purchase yet."), and a cancel is always marked `userCancelled: true`.
The default is unchanged.

**Without the UI.** `@sudobility/consumables_pages/adapters` exports the
adapter functions and the checkout-notice helpers
(`creditPurchaseFeedback`, `isCreditCheckoutInBrowser`, the two English
texts) and imports no page: for a Jest test in a React Native app, or a
module that must not load the UI.

**0.1.9 is breaking for anyone on the former names.** The deprecated
aliases are removed: `configureConsumablesAdapter`,
`createConsumablesAdapter`, `set|clear|hasConsumablesUser`, the per-SDK
sets (`…ConsumablesWeb…`, `…ConsumablesRN…`), `createNativeCreditAdapter`
with `RevenueCatNativeStore` / `NativeCreditStoreOptions`, and the types
`ConsumablesAdapterOptions` / `ConsumablesConfigureOptions`.
`@sudobility/payments` `docs/app-migration.md`, section (l), names the
replacement for each.

## Migrating from `@sudobility/consumables_pages_rn`

- Import from `@sudobility/consumables_pages`; add `@sudobility/ui` and
  `@sudobility/components-rn`; change the Tailwind `content` path. Nothing
  needs `react-native-svg` any more.
- Same component names, props, labels and formatters, except:
  `ManageCreditCouponsPage` no longer takes `contentContainerStyle` and no
  longer scrolls (wrap it in the screen's `ScrollView`), and
  `CreditPaywallDialog`'s `className` now goes on the store inside the
  dialog, not the panel.
- The adapter functions are `configureCreditPayments` /
  `createCreditAdapter` / `set|clear|hasCreditUser`; the former names are
  gone (0.1.9).

## Commands

    bun run test:unit   # vitest (never `bun test`)
    bun run verify      # typecheck + lint + test:unit + build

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
`@sudobility/types`, plus what `@sudobility/ui/components` needs on the
platform (`@sudobility/components` and `@sudobility/design` on web;
`@sudobility/components-rn`, `react-native` and `nativewind` on React Native).
The purchase SDK is an optional peer: `@revenuecat/purchases-js` on web,
`react-native-purchases` on React Native.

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
  configureConsumablesAdapter,
  createConsumablesAdapter,
  setConsumablesUser,
  clearConsumablesUser,
} from '@sudobility/consumables_pages';

configureConsumablesAdapter(REVENUECAT_API_KEY);
initializeConsumables({ apiClient, adapter: createConsumablesAdapter() });
// on sign-in / sign-out
await setConsumablesUser(user.uid, user.email);
await clearConsumablesUser();
```

The neutral functions pick the SDK from `UI_PLATFORM`; the per-SDK ones
(`…ConsumablesWeb…`, `…ConsumablesRN…`) remain, and `createNativeCreditAdapter`
takes a host's own store bridge (`RevenueCatNativeStore`) for macOS/Windows.

## Components

| Component | |
| --- | --- |
| `CreditStorePage` | Balance panel and a grid of packages (1 / 2 from `sm` / 3 from `lg`) |
| `CreditPaywallDialog` | `CreditStorePage` in the shared `FormModal`, titled with why it opened |
| `PurchaseHistoryPage`, `UsageHistoryPage` | Table from `sm`, cards below; "load more" |
| `CreditBalanceBadge` | Pill with the balance, pressable with `onClick` |
| `RevenueCatCreditStore` | Store connected to `consumables_client` (balance, catalog, purchase) |
| `CreditHistoryPage` | Both history feeds, with pagination |
| `RedeemCreditCouponPage`, `ManageCreditCouponsPage` | Coupon redemption and admin (English copy) |

All user-facing strings of the store and history pages come through `labels`,
and dates/amounts through `formatters`. The pages do not scroll: on React
Native put them in a `ScrollView`:

```tsx
<ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}>
  <CreditStorePage {...storeProps} />
</ScrollView>
```

## Migrating from `@sudobility/consumables_pages_rn`

- Import from `@sudobility/consumables_pages`; add `@sudobility/ui` and
  `@sudobility/components-rn`; change the Tailwind `content` path. Nothing
  needs `react-native-svg` any more.
- Same component names, props, labels and formatters, except:
  `ManageCreditCouponsPage` no longer takes `contentContainerStyle` and no
  longer scrolls (wrap it in the screen's `ScrollView`), and
  `CreditPaywallDialog`'s `className` now goes on the store inside the
  dialog, not the panel.
- The adapter functions keep their names; `configureConsumablesAdapter` and
  friends are the platform-neutral equivalents.

## Commands

    bun run test:unit   # vitest (never `bun test`)
    bun run verify      # typecheck + lint + test:unit + build

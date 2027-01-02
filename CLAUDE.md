# consumables_pages

> **Git policy — never auto-commit or auto-push.** Leave your work in the working tree.
> Run `git commit`, `git push`, `gh pr create`, or `scripts/push_all.sh` **only when the user
> explicitly asks in that turn**. Approval for an earlier change does not carry forward, and
> finishing a task is not permission to commit it. Stay on the current branch; do not create
> feature branches for code changes.

UI for the consumable-credits system (credit store, paywall dialog,
purchase/usage history, coupon pages, balance badge) and the RevenueCat
adapters, for **web and React Native apps from one source**. `README.md` shows
how an app wires it. It replaced `consumables_pages_rn` (plan
`sudobility/plans/ui.md`, decision 20; `mcp_pages` is the template).

- npm name `@sudobility/consumables_pages`, published to GitHub Packages
  (`.npmrc`: `@sudobility:registry=https://npm.pkg.github.com`). BUSL-1.1.

## Rules

- **Import UI only from `@sudobility/ui` and its subpaths**
  (`@sudobility/ui/components`, …): no `react-dom`, `react-native`,
  `nativewind`, `react-native-svg`, `@sudobility/components(-rn)`, DOM element
  (`<div>`, `<svg>`), `window`, `document` or `navigator`. ESLint forbids these,
  and `tests/design-system.test.ts` holds every source file to it. The
  contract types (`ui/src/components/contract.ts`) are what both platforms
  accept, so a typecheck here is the check for both. Need something the
  contract lacks? Add it to `@sudobility/components` and
  `@sudobility/components-rn`, regenerate the contract in `ui`, never a
  platform file here.
- Non-UI libraries stay as they are: `@sudobility/consumables_client` (hooks,
  `ConsumablesApiClient`, the `ConsumablesAdapter` seam), `@sudobility/types`.
- Behavior that differs by device is a breakpoint class or a branch on
  `UI_PLATFORM`, in the same file. Where credits are sold is not ours to
  branch on: `@sudobility/payments` decides by platform file. Responsive layout is classes NativeWind also understands:
  history pages render a table in `hidden sm:flex` and cards in `sm:hidden`;
  the store grid is a wrapping `Row` of `w-full sm:w-1/2 lg:w-1/3` cells (no
  CSS grid on React Native). Keep the table: it is the only place the
  `column*` labels are shown.
- Colors are the theme's semantic classes only (`text-foreground`,
  `text-muted-foreground`, `bg-muted`, `bg-card`, `border-border`,
  `text-info`, `bg-warning/10`, …) or the components' `color`/`variant` props.
  Never a palette class (`gray-600`, `text-white`, `bg-theme-*`):
  `tests/design-system.test.ts` enforces it with an empty allow list.
- Presentational components (`CreditStorePage`, `CreditPaywallDialog`,
  `PurchaseHistoryPage`, `UsageHistoryPage`, `CreditBalanceBadge`) take data,
  callbacks, `labels` and `formatters` via props. Connected ones
  (`RevenueCatCreditStore`, `CreditHistoryPage`, the coupon pages) call
  `consumables_client`; the host initializes it first. No fetching, purchase
  or persistence logic here: it belongs in `consumables_client`.
- The coupon forms are not HTML forms: the browser's `required`/`type`/`min`
  checks are code (`parseCredits`, `parseLocalDateTime`, the email pattern)
  and the submit buttons stay disabled until they hold. The expiry is
  `YYYY-MM-DD HH:MM` read as local time, parsed by hand, never by
  `new Date(text)`. Their copy is hardcoded English (no `labels` yet).
- The pages do not scroll: the host puts them in its scrolling screen (on
  React Native a `ScrollView` with the safe-area insets). The paywall is the
  shared `FormModal`, which scrolls its own body.

## The RevenueCat adapter (`src/adapters/`)

**What an app uses** (`payments/docs/app-migration.md` is the recipe):
`configureCreditPayments({ keys, siteUrl })`, `createCreditAdapter(options?)`,
`setCreditUser` / `clearCreditUser` / `hasCreditUser`. No store named, no
platform file. `configureCreditPayments` also registers the one
`onReturnFromCheckout` listener that calls `refreshConsumablesBalance()`
(Windows); calling it again replaces the listener.

`revenuecat.ts` maps `@sudobility/payments` (a required peer) to
`consumables_client`'s `ConsumablesAdapter` and holds the adapter and the
user functions; `index.ts` holds `configureCreditPayments` and re-exports
the rest with the checkout-notice helpers. The library decides the store
from its platform file (the App Store on iOS/macOS, Google Play on Android,
RevenueCat Web Billing on the web and Windows) and loads the SDK; both SDKs
stay optional peers that apps install.

- **0.1.9 is breaking for anyone on the former names**: the deprecated
  aliases are removed (plan `sudobility/plans/payments.md`, step 5):
  `configureConsumablesAdapter`, `createConsumablesAdapter`,
  `set|clear|hasConsumablesUser`, the `…ConsumablesRN…` and
  `…ConsumablesWeb…` sets, `createNativeCreditAdapter`
  (`native-credit.ts`, `RevenueCatNativeStore`, `NativeCreditStoreOptions`),
  `ConsumablesAdapterOptions`, `ConsumablesConfigureOptions`, and the
  "adapter of the other family" code. `payments/docs/app-migration.md` (l)
  lists the replacement for each. Do not bring one back:
  `tests/surface.test.ts` lists every export.
- **Entries**: `.` and `./adapters` (`src/adapters/index.ts`: the adapter
  functions and `../checkoutNotice`, no page and no `@sudobility/ui` at
  run time, so an app's Jest test can load it; it still needs
  `consumables_client` resolvable). Each has a `react-native` condition to
  `src`. Keep UI out of `src/adapters/` and `src/checkoutNotice.ts`.
- **`storePurchase: 'strict'`** (`createCreditAdapter` option, stores only;
  `music_app_rn`): `offeringLookup: 'exact'`, `userChangeCheck:
  'before-and-after'`, the buyer is the user last given to the adapter's
  `setUserId` ("Sign in again before purchasing credits." without one,
  "The purchasing account changed." when it differs afterwards), the
  transaction id is the purchase outcome's own ("The store has not
  confirmed this purchase yet." without one or for another product),
  `package-not-found` is "This credit package is no longer available.", a
  cancel is always marked `userCancelled: true` (the thrown object itself
  when it can be marked). The default (`'lenient'`) is what the package
  always did; do not change it. `tests/revenuecat-rn.test.ts` holds both.
- **No source file names either RevenueCat SDK, not even in a comment or a
  message** (write "the web SDK" / "the store SDK"): an iOS, Android or
  macOS bundle must not hold the web SDK's name, and a web bundle must not
  hold the store SDK's. `tests/purchases-js-sdk.test.ts` holds it.
- **What is the credit stack's own stays in the mapper**: `credits` from
  `product.metadata.credits`; a web purchase without a confirmed
  transaction for that product is refused ("The store has not confirmed
  this credit purchase yet."); a store purchase reports the customer's last
  non-subscription transaction, else `rn_<time>`; `priceCents`, `currency`,
  `source`. The API prepare/confirm steps stay in `consumables_client`.
- **The mapper keeps what the two former adapters did**:
  `CONSUMABLES_PAYMENTS_OPTIONS` (anonymous configure then `logIn`, the
  email as a customer attribute, a failing `logOut` stops the sign-in, a
  new anonymous web id per page, an overtaken web sign-in dropped), the
  SDK's own error rethrown instead of the library's wrapper, a cancelled
  web checkout rethrown as a copy marked `userCancelled`, the buyer checked
  before a web checkout only. `payments/docs/mapping.md`, "Differences",
  lists them; `tests/revenuecat-rn.test.ts` and `tests/revenuecat-web.test.ts`
  hold them against the real library with only the SDK modules stubbed.
- On Windows the library's `purchase` opens
  `<siteUrl>/<lang>/checkout?kind=credits&…` and the mapper rejects with an
  error marked `userCancelled` + `checkoutOpened` (`consumables_client`
  releases the prepared API checkout on `userCancelled`; do not drop it).
  A browser that did not open is `userCancelled` + `checkoutOpened: false`
  + `checkoutOpenFailed` + `url`. Without a host message
  (`checkoutOpenedMessage` / `checkoutOpenFailedMessage`) the error is
  marked `localized: false`. The apps hand `usePurchaseCredits().error` to
  `CreditStorePage` / `CreditPaywallDialog` as `purchaseError`
  (`RevenueCatCreditStore` does it itself) and the page says it
  (`src/checkoutNotice.ts`, `creditPurchaseFeedback`): an info `Alert` from
  `labels.checkoutOpened`, or an error from `labels.checkoutOpenFailed`
  (`{{url}}`), English by default; any other error under the error title.
  `notice` stays for a notice of the host's own and wins. The adapter's
  methods are closures: taking `setUserId` / `getOfferings` off it works.
- **`src/checkout.ts` is the web `/<lang>/checkout` route**:
  `useCheckoutRequest(location)`, `useCheckoutRedirect` / `CheckoutRoute`
  (router-agnostic: the app passes `location` and `navigate`),
  `creditCheckoutProps(request)` → the store's `initialPackageId` /
  `initialOfferingId` (the card is outlined; matched on `storePackageId`
  or `packageId`). The parsing is `@sudobility/payments`'
  (`parseCheckoutUrl`, `resolveCheckoutTarget`); `subscription_pages` holds
  the same file, keep the two alike. Without a `language` option the route
  takes it from the URL: the segment before `/checkout`, else the first
  path segment (`languageOfPath`), else `en`. `adapters/index.ts`,
  `adapters/revenuecat.ts` and `checkout.ts` are the only files that import
  `@sudobility/payments` (`tests/purchases-js-sdk.test.ts`).
- Tests run `@sudobility/payments` for real (`vitest.config.ts` inlines it
  so SDK mocks reach it). `tests/payments-platform.ts` points its `./store`
  at the platform file Metro would pick; the store SDK's `require` is
  answered through `Module._load`.

## Commands

    bun run test:unit   # vitest (never `bun test`)
    bun run verify      # typecheck + lint + test:unit + build

Build is plain `tsc` (`tsconfig.build.json`) then `scripts/fix-esm-imports.mjs`.
Styling is Tailwind class names the host app compiles (NativeWind on React
Native, which reads `src` through the `react-native` export condition; `src`
is in `files`).

Before `@sudobility/ui` is published, test against the sibling working trees:
from `~/projects`, `ui/scripts/dev-sync.sh
mail_box_components,mail_box_components_rn,ui,building_blocks,building_blocks_rn,payments
consumables_pages` (`payments` only while its version here is unpublished). A `bun install` here replaces the copies; run it again
after one.

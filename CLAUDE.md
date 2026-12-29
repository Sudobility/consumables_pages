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
- Behavior that differs by device is a branch on `UI_PLATFORM` (the adapter
  pick, the RN adapter's `apple`/`google` source) or a breakpoint class, in
  the same file. Responsive layout is classes NativeWind also understands:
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

## The RevenueCat adapters (`src/adapters/`)

Implementations of `consumables_client`'s `ConsumablesAdapter`, one per SDK,
both optional peers loaded lazily: `revenuecat-web.ts`
(`@revenuecat/purchases-js`, `import()`) and `revenuecat-rn.ts`
(`react-native-purchases`, `require`, plus `createNativeCreditAdapter` for a
host bridging another store module). Each SDK load sits **directly in a `try`
block**: that is what makes Metro treat it as an optional dependency, so an
RN app without the web SDK still bundles (and a web bundle reports the RN SDK
as not installed). `configureConsumablesAdapter` / `createConsumablesAdapter`
/ `set|clear|hasConsumablesUser` pick the SDK from `UI_PLATFORM`.
`tests/revenuecat-rn.test.ts` holds the RN adapter to the web adapter's rules
(catalog readable signed out, purchase only as a set user, the same refusals
without a key, a failed login retried before a purchase).

## Commands

    bun run test:unit   # vitest (never `bun test`)
    bun run verify      # typecheck + lint + test:unit + build

Build is plain `tsc` (`tsconfig.build.json`) then `scripts/fix-esm-imports.mjs`.
Styling is Tailwind class names the host app compiles (NativeWind on React
Native, which reads `src` through the `react-native` export condition; `src`
is in `files`).

Before `@sudobility/ui` is published, test against the sibling working trees:
from `~/projects`, `ui/scripts/dev-sync.sh
mail_box_components,mail_box_components_rn,ui,building_blocks,building_blocks_rn
consumables_pages`. A `bun install` here replaces the copies; run it again
after one.

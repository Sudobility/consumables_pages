import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    // @sudobility/payments loads the RevenueCat SDKs. It runs through
    // vitest (not Node's own loader) so the tests' SDK mocks reach it and
    // `tests/payments-platform.ts` can pick its platform file.
    server: { deps: { inline: [/@sudobility\/payments/] } },
  },
});

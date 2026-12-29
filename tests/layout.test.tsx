/**
 * The responsive layouts, which replace consumables_pages_rn's
 * `useBreakpoints()`: both layouts are rendered and the breakpoint classes
 * pick one, as media queries on web and window-width queries under
 * NativeWind. jsdom applies no CSS, so what is checked here is the classes
 * and what each layout holds.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CreditStorePage } from '../src/CreditStorePage';
import { PurchaseHistoryPage } from '../src/PurchaseHistoryPage';
import { UsageHistoryPage } from '../src/UsageHistoryPage';

const purchase = {
  id: 1,
  credits: 25,
  source: 'web',
  transaction_ref_id: 'txn_1',
  product_id: 'credits_25',
  price_cents: 1999,
  currency: 'USD',
  created_at: '2026-01-15',
};

function renderPurchases() {
  return render(
    <PurchaseHistoryPage
      purchases={[purchase] as never}
      isLoading={false}
      error={null}
      labels={{
        title: 'Purchase History',
        columnDate: 'Date',
        columnCredits: 'Credits',
        columnSource: 'Source',
        columnProduct: 'Product',
        columnAmount: 'Amount',
        noRecords: 'No purchases yet',
        loadMore: 'Load More',
      }}
      formatters={{
        formatDate: d => d,
        formatAmount: (cents, currency) => `${currency} ${cents / 100}`,
        formatSource: s => s,
      }}
    />
  );
}

describe('the history pages', () => {
  it('show the table from sm up and the cards below it', () => {
    renderPurchases();
    const table = screen.getByRole('table');
    const wide = table.closest('.hidden');
    expect(wide?.className).toContain('sm:flex');
    const cards = screen
      .getAllByText('+25')
      .map(node => node.closest('.sm\\:hidden'))
      .filter(Boolean);
    expect(cards).toHaveLength(1);
  });

  it('head the purchase table date, credits, source and amount, in that order', () => {
    renderPurchases();
    const headers = within(screen.getByRole('table'))
      .getAllByRole('columnheader')
      .map(node => node.textContent);
    expect(headers).toEqual(['Date', 'Credits', 'Source', 'Amount']);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(
      2
    );
  });

  it('head the usage table date and description, and credits only when labelled', () => {
    const usage = { id: 1, filename: 'logo.svg', created_at: '2026-01-15' };
    const labels = {
      title: 'Usage History',
      columnDate: 'Date',
      columnFilename: 'File',
      noRecords: 'No usage yet',
      loadMore: 'Load More',
    };
    const { rerender } = render(
      <UsageHistoryPage
        usages={[usage] as never}
        isLoading={false}
        error={null}
        labels={labels}
        formatters={{ formatDate: d => d }}
      />
    );
    const headers = () =>
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(node => node.textContent);
    expect(headers()).toEqual(['Date', 'File']);

    rerender(
      <UsageHistoryPage
        usages={[usage] as never}
        isLoading={false}
        error={null}
        labels={{ ...labels, columnCredits: 'Credits' }}
        formatters={{ formatDate: d => d }}
      />
    );
    expect(headers()).toEqual(['Date', 'File', 'Credits']);
  });
});

describe('the store grid', () => {
  it('is one package to a row on a phone, two from sm, three from lg', () => {
    render(
      <CreditStorePage
        isAuthenticated
        balance={1}
        packages={[
          {
            packageId: 'pkg_5',
            productId: 'credits_5',
            title: '5',
            description: null,
            credits: 5,
            price: 4.99,
            priceString: '$4.99',
            currencyCode: 'USD',
          },
        ]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={{
          title: 'Store',
          currentBalanceLabel: 'Balance',
          creditsUnit: 'credits',
          purchaseButton: 'Buy',
          purchasingButton: 'Buying',
          noProducts: 'None',
          errorTitle: 'Error',
          loginRequired: 'Log in',
        }}
        formatters={{ formatCredits: n => `${n} credits` }}
      />
    );
    const cell = screen.getByText('$4.99').closest('.w-full.p-2');
    expect(cell?.className).toContain('sm:w-1/2');
    expect(cell?.className).toContain('lg:w-1/3');
  });
});

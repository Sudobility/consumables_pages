import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CreditStorePage } from '../src/CreditStorePage';
import type { CreditStorePageProps } from '../src/types';

const defaultLabels: CreditStorePageProps['labels'] = {
  title: 'Credit Store',
  currentBalanceLabel: 'Current Balance',
  creditsUnit: 'credits',
  purchaseButton: 'Buy',
  purchasingButton: 'Purchasing...',
  noProducts: 'No products available',
  errorTitle: 'Error',
  loginRequired: 'Please log in to purchase credits',
};

const defaultFormatters: CreditStorePageProps['formatters'] = {
  formatCredits: count => `${count} credits`,
};

const packages = [
  {
    packageId: 'pkg_5',
    productId: 'credits_5',
    title: '5 Credits',
    description: null,
    credits: 5,
    price: 4.99,
    priceString: '$4.99',
    currencyCode: 'USD',
  },
  {
    packageId: 'pkg_25',
    productId: 'credits_25',
    title: '25 Credits',
    description: null,
    credits: 25,
    price: 19.99,
    priceString: '$19.99',
    currencyCode: 'USD',
  },
];

describe('CreditStorePage', () => {
  it('should show balance when authenticated', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(screen.getByText('10 credits')).toBeInTheDocument();
    expect(screen.getByText('Current Balance')).toBeInTheDocument();
  });

  it('should show login prompt when not authenticated', () => {
    render(
      <CreditStorePage
        isAuthenticated={false}
        balance={null}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(
      screen.getByText('Please log in to purchase credits')
    ).toBeInTheDocument();
  });

  it('should show loading spinner', () => {
    const { container } = render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={true}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
  });

  it('should show error message', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error='Something went wrong'
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('shows a notice as a notice, without the error title', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        notice='Checkout continues in your browser.'
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(
      screen.getByText('Checkout continues in your browser.')
    ).toBeInTheDocument();
    expect(screen.queryByText(defaultLabels.errorTitle)).toBeNull();
  });

  it('shows no notice unless one is given', () => {
    const { container } = render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('should render packages with buy buttons', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={packages}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(screen.getByText('5 credits')).toBeInTheDocument();
    expect(screen.getByText('25 credits')).toBeInTheDocument();
    expect(screen.getByText('$4.99')).toBeInTheDocument();
    expect(screen.getByText('$19.99')).toBeInTheDocument();
    expect(screen.getAllByText('Buy')).toHaveLength(2);
  });

  it('should call onPurchase when buy button clicked', () => {
    const onPurchase = vi.fn();
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={packages}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={onPurchase}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    const buyButtons = screen.getAllByText('Buy');
    fireEvent.click(buyButtons[0]);
    expect(onPurchase).toHaveBeenCalledWith('pkg_5');
  });

  it('should disable buttons when purchasing', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={packages}
        isLoading={false}
        isPurchasing={true}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    const buttons = screen.getAllByText('Purchasing...');
    expect(buttons[0]).toBeDisabled();
  });

  it('should show no products message', () => {
    render(
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={[]}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
      />
    );
    expect(screen.getByText('No products available')).toBeInTheDocument();
  });

  describe('a refused purchase (purchaseError)', () => {
    const store = (extra: Partial<CreditStorePageProps>) => (
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={packages}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
        {...extra}
      />
    );
    const inBrowser = Object.assign(
      new Error('Checkout opened in your browser.'),
      { userCancelled: true, checkoutOpened: true, localized: false }
    );

    it('says a checkout that went on in the browser as a notice, in English by default', () => {
      render(store({ purchaseError: inBrowser }));
      expect(
        screen.getByText(
          'The credit store opened in your browser. Sign in there with this account to finish the purchase; your balance updates when you return.'
        )
      ).toBeInTheDocument();
      expect(screen.queryByText(defaultLabels.errorTitle)).toBeNull();
    });

    it('says it in the host’s language when the labels have it', () => {
      render(
        store({
          purchaseError: inBrowser,
          labels: { ...defaultLabels, checkoutOpened: 'Im Browser geöffnet.' },
        })
      );
      expect(screen.getByText('Im Browser geöffnet.')).toBeInTheDocument();
      expect(screen.queryByText(defaultLabels.errorTitle)).toBeNull();
    });

    it('says a browser that did not open as an error, with the address', () => {
      render(
        store({
          purchaseError: Object.assign(new Error('Could not open'), {
            userCancelled: true,
            checkoutOpened: false,
            checkoutOpenFailed: true,
            url: 'https://example.com/en/checkout?kind=credits',
            localized: false,
          }),
          labels: {
            ...defaultLabels,
            checkoutOpenFailed: 'Nicht geöffnet: {{url}}',
          },
        })
      );
      expect(
        screen.getByText(
          'Nicht geöffnet: https://example.com/en/checkout?kind=credits'
        )
      ).toBeInTheDocument();
      expect(screen.getByText(defaultLabels.errorTitle)).toBeInTheDocument();
    });

    it('says any other refusal under the error title, before `error`', () => {
      render(
        store({
          purchaseError: new Error('Card declined'),
          error: 'Balance unavailable',
        })
      );
      expect(screen.getByText('Card declined')).toBeInTheDocument();
      expect(screen.queryByText('Balance unavailable')).toBeNull();
    });

    it('lets the host’s own notice win', () => {
      render(store({ purchaseError: inBrowser, notice: 'Host notice.' }));
      expect(screen.getByText('Host notice.')).toBeInTheDocument();
    });
  });

  describe('opened on a package (the checkout route)', () => {
    const offered = [
      {
        ...packages[0],
        packageId: 'credits::pkg_5',
        storePackageId: 'pkg_5',
        offeringId: 'credits',
      },
      {
        ...packages[1],
        packageId: 'credits::pkg_25',
        storePackageId: 'pkg_25',
        offeringId: 'credits',
      },
    ];
    const store = (extra: Partial<CreditStorePageProps>) => (
      <CreditStorePage
        isAuthenticated={true}
        balance={10}
        packages={offered}
        isLoading={false}
        isPurchasing={false}
        error={null}
        onPurchase={vi.fn()}
        onLoginClick={vi.fn()}
        labels={defaultLabels}
        formatters={defaultFormatters}
        {...extra}
      />
    );

    it('outlines that package, by the store’s id, and buys nothing', () => {
      const onPurchase = vi.fn();
      const { container } = render(
        store({
          initialPackageId: 'pkg_25',
          initialOfferingId: 'credits',
          onPurchase,
        })
      );
      const outlined = container.querySelectorAll('.border-primary');
      expect(outlined).toHaveLength(1);
      expect(outlined[0].textContent).toContain('25 credits');
      expect(onPurchase).not.toHaveBeenCalled();
    });

    it('outlines nothing for another offering, an unknown package, or no package', () => {
      for (const extra of [
        { initialPackageId: 'pkg_25', initialOfferingId: 'bonus' },
        { initialPackageId: 'pkg_100' },
        {},
      ]) {
        const { container, unmount } = render(store(extra));
        expect(container.querySelectorAll('.border-primary')).toHaveLength(0);
        unmount();
      }
    });
  });
});

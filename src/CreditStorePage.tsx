/**
 * @fileoverview Credit store page component displaying the user's balance and
 * a responsive grid of purchasable credit packages. Purely presentational --
 * all data and callbacks are passed via props.
 */

import {
  Alert,
  Box,
  Button,
  Card,
  Column,
  Heading,
  Row,
  Text,
} from '@sudobility/ui/components';
import type { CreditPackage } from '@sudobility/consumables_client';
import { creditPurchaseFeedback } from './checkoutNotice';
import { LoadingSpinner } from './LoadingSpinner';
import type { CreditStorePageProps } from './types';

/**
 * Renders a credit store with balance display, purchase packages grid,
 * loading/error states, and a login prompt for unauthenticated users.
 *
 * The grid is one package to a row on a phone, two from `sm` and three from
 * `lg`: a wrapping row of fractional cells, because React Native has no CSS
 * grid (NativeWind reads the `sm:`/`lg:` widths from the window).
 *
 * @param props - See {@link CreditStorePageProps} for full prop documentation.
 */
export function CreditStorePage({
  isAuthenticated,
  balance,
  packages,
  isLoading,
  isPurchasing,
  error: hostError,
  notice: hostNotice,
  purchaseError,
  initialPackageId,
  initialOfferingId,
  onPurchase,
  onLoginClick,
  labels,
  formatters,
  className,
}: CreditStorePageProps) {
  const purchaseDisabled = isPurchasing || !isAuthenticated;
  // A refused purchase is a notice when the checkout went on in the browser
  // (Windows), an error otherwise.
  const feedback = creditPurchaseFeedback(purchaseError, labels);
  const notice = hostNotice ?? feedback.notice;
  const error = feedback.error ?? hostError;
  const isInitialPackage = (pkg: CreditPackage) =>
    initialPackageId !== undefined &&
    (pkg.storePackageId === initialPackageId ||
      pkg.packageId === initialPackageId) &&
    (initialOfferingId === undefined ||
      pkg.offeringId === undefined ||
      pkg.offeringId === initialOfferingId);

  return (
    <Column className={className}>
      {/*
        Omitted when the title is empty, so a host that has already given the
        store a heading of its own -- CreditPaywallDialog, whose heading says
        why it opened -- does not print a second one.
      */}
      {labels.title !== '' && (
        <Heading level={1} size='2xl' weight='bold' className='mb-6'>
          {labels.title}
        </Heading>
      )}

      {/* Balance display */}
      {isAuthenticated && balance !== null && (
        <Box className='mb-8 rounded-lg border border-info/30 bg-info/10 p-4'>
          <Text size='sm' weight='medium' className='text-info'>
            {labels.currentBalanceLabel}
          </Text>
          <Text size='3xl' weight='bold' className='text-info'>
            {formatters.formatCredits(balance)}
          </Text>
        </Box>
      )}

      {/* Error */}
      {error && (
        <Alert
          variant='error'
          title={labels.errorTitle}
          description={error}
          className='mb-6'
        />
      )}

      {/* Notice: not a failure, so no error title and no error colour */}
      {notice && <Alert variant='info' description={notice} className='mb-6' />}

      {/* Login prompt */}
      {!isAuthenticated && (
        <Box className='mb-6 rounded-lg border border-warning/30 bg-warning/10 p-4'>
          <Text size='sm' color='warning'>
            {labels.loginRequired}
          </Text>
          <Row className='mt-2'>
            <Button variant='primary' onClick={() => onLoginClick()}>
              {labels.loginButton ?? 'Log in'}
            </Button>
          </Row>
        </Box>
      )}

      {/* Loading */}
      {isLoading && <LoadingSpinner />}

      {/* No products */}
      {!isLoading && packages.length === 0 && (
        <Text color='muted' align='center' className='py-8'>
          {labels.noProducts}
        </Text>
      )}

      {/* Credit packages grid */}
      {!isLoading && packages.length > 0 && (
        <Row wrap spacing='none' align='stretch' className='-m-2'>
          {packages.map(pkg => (
            <Box key={pkg.packageId} className='w-full p-2 sm:w-1/2 lg:w-1/3'>
              <Card
                variant='bordered'
                padding='lg'
                className={
                  isInitialPackage(pkg)
                    ? 'border-2 border-primary shadow-sm'
                    : 'shadow-sm'
                }
              >
                <Column align='center'>
                  <Text size='3xl' weight='bold' align='center'>
                    {formatters.formatCredits(pkg.credits)}
                  </Text>
                  {pkg.description && (
                    <Text
                      size='sm'
                      color='muted'
                      align='center'
                      className='mt-1'
                    >
                      {pkg.description}
                    </Text>
                  )}
                  {formatters.getPackageDescription && (
                    <Text
                      size='sm'
                      color='muted'
                      align='center'
                      className='mt-1'
                    >
                      {formatters.getPackageDescription(pkg.packageId)}
                    </Text>
                  )}
                  <Text
                    size='xl'
                    weight='semibold'
                    align='center'
                    className='mt-3 text-info'
                  >
                    {pkg.priceString}
                  </Text>
                  <Button
                    variant='primary'
                    disabled={purchaseDisabled}
                    onClick={() => void onPurchase(pkg.packageId)}
                    className='mt-4 w-full'
                  >
                    {isPurchasing
                      ? labels.purchasingButton
                      : labels.purchaseButton}
                  </Button>
                </Column>
              </Card>
            </Box>
          ))}
        </Row>
      )}
    </Column>
  );
}

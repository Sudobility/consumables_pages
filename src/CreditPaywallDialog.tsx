/**
 * @fileoverview Modal shown when an action is refused for want of credits.
 * Wraps CreditStorePage in a dialog so a product can sell credits at the
 * moment of refusal rather than sending the user away to a store page and
 * losing whatever they were doing. Purely presentational -- all data,
 * callbacks and copy are passed via props.
 */

import { FormModal, Text } from '@sudobility/ui/components';
import { CreditStorePage } from './CreditStorePage';
import type { CreditPaywallDialogProps } from './types';

/**
 * Renders the credit store in the shared `FormModal`, titled with why it
 * appeared. The modal owns what a dialog must do on each platform: it is
 * named by its title, Escape (web) and the back button or the screen
 * reader's escape gesture (React Native) dismiss it, a press on the backdrop
 * dismisses it and one inside the panel does not; full screen on a phone, a
 * centred card on a wider window; the body scrolls.
 *
 * @param props - See {@link CreditPaywallDialogProps} for full prop documentation.
 */
export function CreditPaywallDialog({
  isOpen,
  onClose,
  isAuthenticated,
  balance,
  packages,
  isLoading,
  isPurchasing,
  error,
  notice,
  purchaseError,
  initialPackageId,
  initialOfferingId,
  onPurchase,
  onLoginClick,
  labels,
  formatters,
  className,
}: CreditPaywallDialogProps) {
  return (
    <FormModal
      open={isOpen}
      onClose={onClose}
      title={labels.paywallTitle}
      closeAriaLabel={labels.closeLabel}
      size='large'
    >
      {labels.paywallMessage && (
        <Text size='sm' color='muted' className='mb-4'>
          {labels.paywallMessage}
        </Text>
      )}
      {/*
        The store, with its own heading suppressed: the dialog's title
        already says what this is, and two would read as two sections.
      */}
      <CreditStorePage
        isAuthenticated={isAuthenticated}
        balance={balance}
        packages={packages}
        isLoading={isLoading}
        isPurchasing={isPurchasing}
        error={error}
        notice={notice}
        purchaseError={purchaseError}
        initialPackageId={initialPackageId}
        initialOfferingId={initialOfferingId}
        onPurchase={onPurchase}
        onLoginClick={onLoginClick}
        labels={{ ...labels, title: '' }}
        formatters={formatters}
        className={className}
      />
    </FormModal>
  );
}

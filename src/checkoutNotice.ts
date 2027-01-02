/**
 * What a refused credit purchase says to the buyer.
 *
 * On Windows a purchase opens the web app's checkout in the browser and the
 * adapter rejects: nothing was bought here, and nothing went wrong. That
 * rejection (`checkoutOpened`) is a notice, not an error. The pages read
 * it from `purchaseError`; these functions are for a host with a store of
 * its own design.
 */
import type { CreditStorePageLabels } from './types';

/** The English of `labels.checkoutOpened`. */
export const CREDIT_CHECKOUT_OPENED_TEXT =
  'The credit store opened in your browser. Sign in there with this account to finish the purchase; your balance updates when you return.';

/** The English of `labels.checkoutOpenFailed`; `{{url}}` is the address. */
export const CREDIT_CHECKOUT_OPEN_FAILED_TEXT =
  'Could not open the credit store in your browser ({{url}}).';

interface CheckoutMarks {
  checkoutOpened?: unknown;
  checkoutOpenFailed?: unknown;
  url?: unknown;
  localized?: unknown;
}

/** Whether a purchase rejection says the checkout went on in the browser. */
export function isCreditCheckoutInBrowser(error: unknown): boolean {
  return (
    error instanceof Error && (error as CheckoutMarks).checkoutOpened === true
  );
}

/**
 * The notice and the error a purchase rejection stands for (one of them
 * null; both null without a rejection). The adapter's own English
 * sentences are replaced by `labels.checkoutOpened` /
 * `labels.checkoutOpenFailed`, or their English defaults; a sentence the
 * host gave the adapter, and any other error's message, is kept.
 */
export function creditPurchaseFeedback(
  error: unknown,
  labels: Pick<
    CreditStorePageLabels,
    'checkoutOpened' | 'checkoutOpenFailed'
  > = {}
): { notice: string | null; error: string | null } {
  if (error === null || error === undefined) {
    return { notice: null, error: null };
  }
  if (!(error instanceof Error)) return { notice: null, error: String(error) };

  const marks = error as CheckoutMarks;
  if (marks.checkoutOpened === true) {
    return {
      notice:
        marks.localized === false
          ? (labels.checkoutOpened ?? CREDIT_CHECKOUT_OPENED_TEXT)
          : error.message,
      error: null,
    };
  }
  if (marks.checkoutOpenFailed === true && marks.localized === false) {
    return {
      notice: null,
      error: (
        labels.checkoutOpenFailed ?? CREDIT_CHECKOUT_OPEN_FAILED_TEXT
      ).replace('{{url}}', typeof marks.url === 'string' ? marks.url : ''),
    };
  }
  return { notice: null, error: error.message };
}

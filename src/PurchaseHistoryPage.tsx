/**
 * @fileoverview Purchase history page component with responsive table (wide
 * windows) and card (narrow windows) layouts. Supports load-more pagination.
 */

import type {
  ConsumablePurchaseRecord,
  ConsumableSource,
} from '@sudobility/types';
import { Column, Row, Text } from '@sudobility/ui/components';
import { HistoryLayout } from './HistoryLayout';
import type { PurchaseHistoryPageProps } from './types';

/**
 * Renders a paginated list of purchase records.
 * Wide windows (`sm` and up): table with date, credits, source, and amount
 * columns. Narrow windows: compact cards.
 * @param props - See {@link PurchaseHistoryPageProps} for full prop documentation.
 */
export function PurchaseHistoryPage({
  purchases,
  isLoading,
  error,
  onLoadMore,
  hasMore,
  labels,
  formatters,
  className,
  emptyStateComponent,
}: PurchaseHistoryPageProps) {
  const source = (purchase: ConsumablePurchaseRecord) =>
    formatters.formatSource(purchase.source as ConsumableSource);
  const amount = (purchase: ConsumablePurchaseRecord) =>
    purchase.price_cents != null && purchase.currency
      ? formatters.formatAmount(purchase.price_cents, purchase.currency)
      : null;

  return (
    <HistoryLayout
      title={labels.title}
      rows={purchases}
      rowKey={purchase => String(purchase.id)}
      isLoading={isLoading}
      error={error}
      noRecords={labels.noRecords}
      emptyStateComponent={emptyStateComponent}
      loadMore={labels.loadMore}
      onLoadMore={onLoadMore}
      hasMore={hasMore}
      className={className}
      columns={[
        {
          key: 'date',
          label: labels.columnDate,
          render: purchase => (
            <Text size='sm'>{formatters.formatDate(purchase.created_at)}</Text>
          ),
        },
        {
          key: 'credits',
          label: labels.columnCredits,
          align: 'right',
          render: purchase => (
            <Text size='sm' weight='medium' color='success' align='right'>
              +{purchase.credits}
            </Text>
          ),
        },
        {
          key: 'source',
          label: labels.columnSource,
          render: purchase => (
            <Text size='sm' color='muted'>
              {source(purchase)}
            </Text>
          ),
        },
        {
          key: 'amount',
          label: labels.columnAmount,
          align: 'right',
          render: purchase => (
            <Text size='sm' color='muted' align='right'>
              {amount(purchase) ?? '-'}
            </Text>
          ),
        },
      ]}
      card={purchase => (
        <Row justify='between' align='start'>
          <Column>
            <Text size='sm' color='muted'>
              {formatters.formatDate(purchase.created_at)}
            </Text>
            <Text size='sm' color='muted'>
              {source(purchase)}
            </Text>
          </Column>
          <Column align='end'>
            <Text weight='medium' color='success' align='right'>
              +{purchase.credits}
            </Text>
            {purchase.price_cents != null && purchase.currency && (
              <Text size='sm' color='muted' align='right'>
                {formatters.formatAmount(
                  purchase.price_cents,
                  purchase.currency
                )}
              </Text>
            )}
          </Column>
        </Row>
      )}
    />
  );
}

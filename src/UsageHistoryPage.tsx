/**
 * @fileoverview Usage history page component with responsive table (wide
 * windows) and card (narrow windows) layouts. Supports load-more pagination.
 */

import type { ConsumableUsageRecord } from '@sudobility/types';
import { Text } from '@sudobility/ui/components';
import { HistoryLayout, type HistoryColumn } from './HistoryLayout';
import type { UsageHistoryPageProps } from './types';

/** Whichever the product sets: a file-based product fills `filename`; one
 * that spends credits on something else fills `reference`. */
const describe = (usage: ConsumableUsageRecord) =>
  usage.reference || usage.filename || '-';

/** Absent means one, never zero: rows written before variable amounts
 * existed spent exactly one credit. */
const spent = (usage: ConsumableUsageRecord) => usage.credits ?? 1;

/**
 * Renders a paginated list of usage records.
 * Wide windows (`sm` and up): table with date, description and (optionally)
 * credits columns. Narrow windows: compact cards.
 * @param props - See {@link UsageHistoryPageProps} for full prop documentation.
 */
export function UsageHistoryPage({
  usages,
  isLoading,
  error,
  onLoadMore,
  hasMore,
  labels,
  formatters,
  className,
  emptyStateComponent,
}: UsageHistoryPageProps) {
  const columns: HistoryColumn<ConsumableUsageRecord>[] = [
    {
      key: 'date',
      label: labels.columnDate,
      render: usage => (
        <Text size='sm'>{formatters.formatDate(usage.created_at)}</Text>
      ),
    },
    {
      key: 'description',
      label: labels.columnFilename,
      render: usage => (
        <Text size='sm' color='muted'>
          {describe(usage)}
        </Text>
      ),
    },
  ];
  // Opt-in: a product that spends exactly one credit per use gains no column.
  if (labels.columnCredits !== undefined) {
    columns.push({
      key: 'credits',
      label: labels.columnCredits,
      align: 'right',
      render: usage => (
        <Text size='sm' align='right' className='tabular-nums'>
          {spent(usage)}
        </Text>
      ),
    });
  }

  return (
    <HistoryLayout
      title={labels.title}
      rows={usages}
      rowKey={usage => String(usage.id)}
      columns={columns}
      isLoading={isLoading}
      error={error}
      noRecords={labels.noRecords}
      emptyStateComponent={emptyStateComponent}
      loadMore={labels.loadMore}
      onLoadMore={onLoadMore}
      hasMore={hasMore}
      className={className}
      card={usage => (
        <>
          <Text size='sm' color='muted'>
            {formatters.formatDate(usage.created_at)}
          </Text>
          <Text size='sm' weight='medium'>
            {describe(usage)}
          </Text>
          {labels.columnCredits !== undefined && (
            <Text size='sm' color='muted'>
              {`${labels.columnCredits}: ${spent(usage)}`}
            </Text>
          )}
        </>
      )}
    />
  );
}

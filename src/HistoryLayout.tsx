/**
 * @fileoverview The frame both history pages share: title, error, loading,
 * empty state, then the records as a table from the `sm` breakpoint and as
 * cards below it, and a "load more" action. Internal -- not exported from
 * the package barrel.
 */

import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Column,
  Heading,
  Row,
  Table,
  Text,
} from '@sudobility/ui/components';
import { LoadingSpinner } from './LoadingSpinner';

/** One column of the wide layout's table. */
export interface HistoryColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

export interface HistoryLayoutProps<T> {
  title: string;
  rows: T[];
  rowKey: (row: T) => string;
  columns: HistoryColumn<T>[];
  /** The narrow layout's card for one record. */
  card: (row: T) => ReactNode;
  isLoading: boolean;
  error: string | null;
  noRecords: string;
  emptyStateComponent?: ReactNode;
  loadMore: string;
  onLoadMore?: () => void;
  hasMore?: boolean;
  className?: string;
}

/**
 * Both layouts are rendered and the theme's breakpoint classes show one:
 * `hidden sm:flex` and `sm:hidden` are media queries on web and window-width
 * queries under NativeWind, so neither platform needs a hook for it. Keep the
 * table: it is the only place the `column*` labels are shown.
 */
export function HistoryLayout<T extends Record<string, any>>({
  title,
  rows,
  rowKey,
  columns,
  card,
  isLoading,
  error,
  noRecords,
  emptyStateComponent,
  loadMore,
  onLoadMore,
  hasMore,
  className,
}: HistoryLayoutProps<T>) {
  return (
    <Column className={className}>
      <Heading level={1} size='2xl' weight='bold' className='mb-6'>
        {title}
      </Heading>

      {error && <Alert variant='error' description={error} className='mb-4' />}

      {isLoading && <LoadingSpinner />}

      {!isLoading &&
        rows.length === 0 &&
        (emptyStateComponent ?? (
          <Text color='muted' align='center' className='py-8'>
            {noRecords}
          </Text>
        ))}

      {!isLoading && rows.length > 0 && (
        <>
          {/* Wide windows: a table */}
          <Box className='hidden sm:flex sm:flex-col'>
            <Table<T>
              compact
              aria-label={title}
              columns={columns.map(column => ({
                key: column.key,
                label: column.label,
                align: column.align ?? 'left',
                render: row => column.render(row),
              }))}
              data={rows}
              keyExtractor={rowKey}
            />
          </Box>

          {/* Narrow windows: cards */}
          <Column spacing='sm' className='sm:hidden'>
            {rows.map(row => (
              <Box
                key={rowKey(row)}
                className='rounded-lg border border-border bg-card p-4'
              >
                <>{card(row)}</>
              </Box>
            ))}
          </Column>

          {hasMore && onLoadMore && (
            <Row justify='center' className='mt-4'>
              <Button variant='ghost' onClick={() => onLoadMore()}>
                {loadMore}
              </Button>
            </Row>
          )}
        </>
      )}
    </Column>
  );
}

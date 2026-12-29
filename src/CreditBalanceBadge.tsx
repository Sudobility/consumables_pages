/**
 * @fileoverview Inline credit balance badge for topbar integration.
 * Displays a pill-shaped badge with a coin icon and the current balance. Pressable when
 * onClick is provided, otherwise static.
 */

import {
  Badge,
  CurrencyDollarIconSolid,
  Pressable,
  Text,
  cn,
} from '@sudobility/ui/components';
import type { CreditBalanceBadgeProps } from './types';

/**
 * Renders a small inline badge showing the user's credit balance.
 * Primary when balance > 0, danger when it is 0. Renders nothing when the
 * balance is null.
 *
 * @param props - See {@link CreditBalanceBadgeProps} for full prop documentation.
 */
export function CreditBalanceBadge({
  balance,
  isLoading,
  onClick,
  className,
}: CreditBalanceBadgeProps) {
  if (isLoading) {
    return (
      <Text
        size='xs'
        weight='medium'
        color='muted'
        role='status'
        aria-label='Loading balance'
        className={cn('animate-pulse px-2.5 py-1', className)}
      >
        ...
      </Text>
    );
  }

  if (balance === null) return null;

  const badge = (
    <Badge
      variant={balance > 0 ? 'primary' : 'danger'}
      size='sm'
      pill
      icon={<CurrencyDollarIconSolid aria-hidden className='h-3.5 w-3.5' />}
      className={onClick ? undefined : className}
    >
      {balance}
    </Badge>
  );

  if (!onClick) return badge;

  return (
    <Pressable
      aria-label={`Credit balance: ${balance}`}
      onClick={() => onClick()}
      className={cn('rounded-full hover:opacity-80', className)}
    >
      {badge}
    </Pressable>
  );
}

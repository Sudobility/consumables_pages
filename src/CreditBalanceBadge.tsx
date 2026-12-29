/**
 * @fileoverview Inline credit balance badge for topbar integration.
 * Displays a pill-shaped badge with the current balance. Pressable when
 * onClick is provided, otherwise static.
 */

import { Badge, Button, Text, cn } from '@sudobility/ui/components';
import type { CreditBalanceBadgeProps } from './types';

/**
 * Renders a small inline badge showing the user's credit balance.
 * Primary when balance > 0, danger when it is 0. Renders nothing when the
 * balance is null.
 *
 * The coin icon the earlier web and React Native badges drew is gone: the
 * `@sudobility/ui` contract offers no icon set yet, and a hand-drawn SVG is a
 * DOM element on web and a `react-native-svg` one on RN.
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
      className={onClick ? undefined : className}
    >
      {balance}
    </Badge>
  );

  if (!onClick) return badge;

  return (
    <Button
      variant='ghost'
      size='sm'
      aria-label={`Credit balance: ${balance}`}
      onClick={() => onClick()}
      className={cn('h-auto rounded-full p-0 hover:opacity-80', className)}
    >
      {badge}
    </Button>
  );
}

import { memo } from 'react';
import { Typography } from '@mui/material';
import { Bar, BarTrack, Row, Root } from './UsageLimitList.styles';

export interface UsageLimitItem {
  key: string;
  label: string;
  used: number;
  /** `null` means unlimited (`SubscriptionResponseDto.usage.*.limit`, BILLING_FDD §9). */
  limit: number | null;
}

export interface UsageLimitListProps {
  items: UsageLimitItem[];
}

/**
 * Pure — usage-vs-limit display for `SubscriptionResponseDto.usage` (restaurants vs. plan
 * max, staff vs. plan max per BILLING_FDD §9). A `limit: null` row renders "used, unlimited"
 * with no bar rather than a synthetic 0%/100% — collapsing "unlimited" to a number would
 * misrepresent the one real value being displayed (FDD §1). No fetching/context — the caller
 * derives `items` from the loaded subscription.
 */
export const UsageLimitList = memo(function UsageLimitList({ items }: UsageLimitListProps) {
  return (
    <Root>
      {items.map((item) => {
        const percent = item.limit ? Math.min(100, Math.round((item.used / item.limit) * 100)) : null;
        return (
          <Row key={item.key}>
            <Typography variant="body2">
              {item.label}: {item.used}
              {item.limit === null ? ' (unlimited)' : ` / ${item.limit}`}
            </Typography>
            {percent !== null ? (
              <BarTrack>
                <Bar $percent={percent} $isOverLimit={item.used > (item.limit ?? Infinity)} />
              </BarTrack>
            ) : null}
          </Row>
        );
      })}
    </Root>
  );
});

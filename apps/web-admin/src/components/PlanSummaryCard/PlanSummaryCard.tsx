import { memo } from 'react';
import { Typography } from '@mui/material';
import { StatusBadge } from '@shift-tracker/ui';
import { DetailRow, Root, TrialText } from './PlanSummaryCard.styles';

export interface PlanSummaryCardProps {
  planName: string;
  status: string;
  currentPeriodStart: Date | string;
  currentPeriodEnd: Date | string;
  trialEndsAt: Date | string | null;
  cancelAtPeriodEnd: boolean;
}

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  ACTIVE: 'success',
  TRIALING: 'info',
  PAST_DUE: 'warning',
  CANCELED: 'error',
};

function formatDate(value: Date | string): string {
  return new Date(value).toLocaleDateString();
}

/**
 * Pure — current-plan summary (BILLING_FDD §9/§10's Billing settings screen). Renders the
 * plan name, a `StatusBadge` for `Subscription.status`, the current billing period, an
 * inline trial-countdown line when `trialEndsAt` is set, and a "cancels at period end"
 * notice when `cancelAtPeriodEnd` is true. No fetching/context — `BillingSettingsView`
 * hands this the already-loaded `SubscriptionResponseDto` fields.
 */
export const PlanSummaryCard = memo(function PlanSummaryCard({
  planName,
  status,
  currentPeriodStart,
  currentPeriodEnd,
  trialEndsAt,
  cancelAtPeriodEnd,
}: PlanSummaryCardProps) {
  const daysUntilTrialEnd = trialEndsAt
    ? Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
    : null;

  return (
    <Root>
      <DetailRow>
        <Typography variant="h6">{planName}</Typography>
        <StatusBadge label={status} color={STATUS_COLOR[status] ?? 'default'} />
      </DetailRow>
      <Typography variant="body2" color="text.secondary">
        Current period: {formatDate(currentPeriodStart)} – {formatDate(currentPeriodEnd)}
      </Typography>
      {trialEndsAt ? (
        <TrialText variant="body2">
          Trial ends {formatDate(trialEndsAt)} ({daysUntilTrialEnd} day{daysUntilTrialEnd === 1 ? '' : 's'} left)
        </TrialText>
      ) : null}
      {cancelAtPeriodEnd ? (
        <Typography variant="body2" color="error.main">
          Cancels at the end of the current period.
        </Typography>
      ) : null}
    </Root>
  );
});

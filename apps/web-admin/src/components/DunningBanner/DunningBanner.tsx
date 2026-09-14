import { memo } from 'react';
import { Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { Root, BannerLink } from './DunningBanner.styles';

export interface DunningBannerProps {
  isVisible: boolean;
}

/**
 * Read-only, notice-style banner for Billing Phase B4 (BILLING_FDD §9): surfaces a payment
 * problem on key admin pages during `PAST_DUE`. Pure: whether `dunningStatus === 'PAST_DUE'`
 * is decided one layer up (`AdminShellView`) via `useDunningStatus` — this component only
 * knows `isVisible`. No inline retry/update-card action here; that flow lives on the hosted
 * provider page linked from the Billing settings page (Phase B3). Renders nothing (not an
 * empty element) when not applicable.
 */
export const DunningBanner = memo(function DunningBanner({ isVisible }: DunningBannerProps) {
  if (!isVisible) {
    return null;
  }

  return (
    <Root>
      <Typography variant="body2">
        There&apos;s a problem with your payment. Update your billing details to avoid losing access.
      </Typography>
      <BannerLink variant="body2" component={RouterLink} to="/billing">
        Update billing details
      </BannerLink>
    </Root>
  );
});

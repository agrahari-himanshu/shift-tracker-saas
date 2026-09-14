import { memo } from 'react';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { Button, Dropdown, StatusBadge } from '@shift-tracker/ui';
import type { PlatformCompanyResponseDto } from '@shift-tracker/types';
import { ActionsGroup, CompanyName, IdentityGroup, NameStack, ProviderErrorText, ProviderGroup, Root } from './CompanyRow.styles';

const PAYMENT_PROVIDER_OPTIONS = [
  { value: 'STRIPE', label: 'Stripe' },
  { value: 'RAZORPAY', label: 'Razorpay' },
];

export interface CompanyRowProps {
  company: PlatformCompanyResponseDto;
  onSuspend: (companyId: string) => void;
  onReinstate: (companyId: string) => void;
  onProviderChange: (companyId: string, paymentProvider: 'STRIPE' | 'RAZORPAY') => void;
  /**
   * Blocking-error message for this row's payment-provider control (the
   * BILLING_FDD §5 409 — a live provider subscription blocks the switch).
   * Purely rendered as given; this component never fetches or interprets
   * the error itself (frontend TDD §3's pure-component definition).
   */
  providerError?: string;
}

/**
 * Company list row + suspend/reinstate/payment-provider action callbacks
 * (frontend TDD §3.4). Pure: this component never calls the API —
 * `onSuspend`/`onReinstate`/`onProviderChange` are callback props, the
 * caller decides what confirming means (`ConfirmDialog`) for every action
 * including provider change, which now requires confirmation (BILLING_FDD §5).
 */
export const CompanyRow = memo(function CompanyRow({
  company,
  onSuspend,
  onReinstate,
  onProviderChange,
  providerError,
}: CompanyRowProps) {
  return (
    <Root>
      <IdentityGroup>
        <NameStack>
          <CompanyName variant="body2">{company.name}</CompanyName>
          <Typography variant="caption" color="text.secondary">
            {company.ownerEmail}
          </Typography>
        </NameStack>
        <StatusBadge label={company.status} color={company.status === 'ACTIVE' ? 'success' : 'error'} />
      </IdentityGroup>
      <ActionsGroup>
        <ProviderGroup>
          <Dropdown
            label="Provider"
            value={company.paymentProvider}
            options={PAYMENT_PROVIDER_OPTIONS}
            onChange={(value) => onProviderChange(company.id, value as 'STRIPE' | 'RAZORPAY')}
          />
          {providerError ? <ProviderErrorText variant="caption">{providerError}</ProviderErrorText> : null}
        </ProviderGroup>
        <Link component={RouterLink} to={`/companies/${company.id}/feature-flags`} variant="body2">
          Feature Flags
        </Link>
        {company.status === 'ACTIVE' ? (
          <Button variant="text" color="error" onClick={() => onSuspend(company.id)}>
            Suspend
          </Button>
        ) : (
          <Button variant="text" color="primary" onClick={() => onReinstate(company.id)}>
            Reinstate
          </Button>
        )}
      </ActionsGroup>
    </Root>
  );
});

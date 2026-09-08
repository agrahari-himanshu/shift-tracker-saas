import { memo } from 'react';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { Button, StatusBadge } from '@shift-tracker/ui';
import type { PlatformCompanyResponseDto } from '@shift-tracker/types';
import { ActionsGroup, CompanyName, IdentityGroup, NameStack, Root } from './CompanyRow.styles';

export interface CompanyRowProps {
  company: PlatformCompanyResponseDto;
  onSuspend: (companyId: string) => void;
  onReinstate: (companyId: string) => void;
}

/**
 * Company list row + suspend/reinstate action callback (frontend TDD §3.4).
 * Pure: this component never calls the API — `onSuspend`/`onReinstate` are
 * callback props, the caller decides what confirming means (`ConfirmDialog`).
 */
export const CompanyRow = memo(function CompanyRow({ company, onSuspend, onReinstate }: CompanyRowProps) {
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

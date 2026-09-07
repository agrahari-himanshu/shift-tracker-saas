import { memo } from 'react';
import { Switch, Typography } from '@mui/material';
import type { CompanyFeatureFlagResponseDto, FeatureKey } from '@shift-tracker/types';
import { Labels, Root } from './FeatureFlagRow.styles';

export interface FeatureFlagRowProps {
  flag: CompanyFeatureFlagResponseDto;
  isSaving: boolean;
  onToggle: (key: FeatureKey, enabled: boolean) => void;
}

/**
 * Catalog default + per-company override toggle (frontend TDD §3.4). Scoped so
 * it can only ever render inside `web-platform` — never imported by `web-admin`
 * (FDD §5). Pure: `onToggle` is a callback, this component never writes
 * `CompanyFeatureFlag` itself.
 */
export const FeatureFlagRow = memo(function FeatureFlagRow({ flag, isSaving, onToggle }: FeatureFlagRowProps) {
  return (
    <Root>
      <Labels>
        <Typography variant="body2">{flag.key}</Typography>
        <Typography variant="caption" color="text.secondary">
          {flag.description}
        </Typography>
      </Labels>
      <Switch
        checked={flag.effective}
        disabled={isSaving}
        onChange={(_, checked) => onToggle(flag.key, checked)}
      />
    </Root>
  );
});

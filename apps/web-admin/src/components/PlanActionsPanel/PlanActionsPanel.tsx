import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button, Dropdown } from '@shift-tracker/ui';
import { ErrorText, Root } from './PlanActionsPanel.styles';

export type PlanKey = 'FREE' | 'PRO' | 'ENTERPRISE';

const PLAN_OPTIONS: { value: PlanKey; label: string }[] = [
  { value: 'FREE', label: 'Free' },
  { value: 'PRO', label: 'Pro' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
];

export interface PlanActionsPanelProps {
  selectedPlanKey: PlanKey;
  onSelectedPlanKeyChange: (planKey: PlanKey) => void;
  onChangePlan: () => void;
  isChangingPlan: boolean;
  checkoutError?: string | null;
  onRequestCancel: () => void;
  isCancelDisabled: boolean;
  cancelError?: string | null;
  /** Omit the cancel section entirely when there is no subscription to cancel. */
  hideCancelSection?: boolean;
}

/**
 * Pure — the "change plan" / "cancel" action area (BILLING_FDD §9/§10). `onChangePlan`
 * starts hosted checkout for whatever plan the Dropdown currently holds; `onRequestCancel`
 * only opens the confirm step (the actual cancel call lives behind `ConfirmDialog`, one
 * layer up in `BillingSettingsView`, per frontend TDD §3's pure-component contract — this
 * component never decides consequential actions unconfirmed). `checkoutError`/`cancelError`
 * surface the 409 ("no real provider subscription to act on yet, use checkout instead")
 * inline rather than silently.
 */
export const PlanActionsPanel = memo(function PlanActionsPanel({
  selectedPlanKey,
  onSelectedPlanKeyChange,
  onChangePlan,
  isChangingPlan,
  checkoutError,
  onRequestCancel,
  isCancelDisabled,
  cancelError,
  hideCancelSection,
}: PlanActionsPanelProps) {
  return (
    <Root>
      <Typography variant="subtitle1">Change plan</Typography>
      <Dropdown
        label="Plan"
        value={selectedPlanKey}
        options={PLAN_OPTIONS}
        onChange={(value) => onSelectedPlanKeyChange(value as PlanKey)}
      />
      <Button onClick={onChangePlan} isLoading={isChangingPlan}>
        Change plan
      </Button>
      {checkoutError ? <ErrorText variant="body2">{checkoutError}</ErrorText> : null}

      {hideCancelSection ? null : (
        <>
          <Typography variant="subtitle1">Cancel subscription</Typography>
          <Button variant="outlined" color="error" onClick={onRequestCancel} disabled={isCancelDisabled}>
            Cancel subscription
          </Button>
          {cancelError ? <ErrorText variant="body2">{cancelError}</ErrorText> : null}
        </>
      )}
    </Root>
  );
});

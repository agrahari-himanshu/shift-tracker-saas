import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PlanActionsPanel } from './PlanActionsPanel';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('PlanActionsPanel', () => {
  it('renders the plan dropdown and both action buttons', () => {
    renderWithTheme(
      <PlanActionsPanel
        selectedPlanKey="PRO"
        onSelectedPlanKeyChange={vi.fn()}
        onChangePlan={vi.fn()}
        isChangingPlan={false}
        onRequestCancel={vi.fn()}
        isCancelDisabled={false}
      />,
    );
    expect(screen.getByText('Change plan', { selector: 'button' })).toBeInTheDocument();
    expect(screen.getByText('Cancel subscription', { selector: 'button' })).toBeInTheDocument();
  });

  it('renders inline checkoutError / cancelError text when provided', () => {
    renderWithTheme(
      <PlanActionsPanel
        selectedPlanKey="PRO"
        onSelectedPlanKeyChange={vi.fn()}
        onChangePlan={vi.fn()}
        isChangingPlan={false}
        checkoutError="No real provider subscription to act on yet"
        onRequestCancel={vi.fn()}
        isCancelDisabled={false}
        cancelError="Nothing to cancel"
      />,
    );
    expect(screen.getByText('No real provider subscription to act on yet')).toBeInTheDocument();
    expect(screen.getByText('Nothing to cancel')).toBeInTheDocument();
  });

  /**
   * PlanActionsPanel is pure (frontend TDD §3): it never calls a cancel API itself. Clicking
   * "Cancel subscription" only opens the confirm step one layer up (BillingSettingsView's
   * ConfirmDialog, per this component's own docstring) via `onRequestCancel` — this component
   * has no cancel-API prop at all, so there is nothing here that could fire before confirmation.
   */
  it('clicking "Cancel subscription" calls onRequestCancel only — it never performs the cancel itself', async () => {
    const user = userEvent.setup();
    const onRequestCancel = vi.fn();
    const onChangePlan = vi.fn();
    renderWithTheme(
      <PlanActionsPanel
        selectedPlanKey="PRO"
        onSelectedPlanKeyChange={vi.fn()}
        onChangePlan={onChangePlan}
        isChangingPlan={false}
        onRequestCancel={onRequestCancel}
        isCancelDisabled={false}
      />,
    );
    await user.click(screen.getByText('Cancel subscription', { selector: 'button' }));
    expect(onRequestCancel).toHaveBeenCalledTimes(1);
    expect(onChangePlan).not.toHaveBeenCalled();
  });

  it('disables the cancel button when isCancelDisabled is true', () => {
    renderWithTheme(
      <PlanActionsPanel
        selectedPlanKey="PRO"
        onSelectedPlanKeyChange={vi.fn()}
        onChangePlan={vi.fn()}
        isChangingPlan={false}
        onRequestCancel={vi.fn()}
        isCancelDisabled={true}
      />,
    );
    expect(screen.getByText('Cancel subscription', { selector: 'button' })).toBeDisabled();
  });

  it('calls onChangePlan when "Change plan" is clicked', async () => {
    const user = userEvent.setup();
    const onChangePlan = vi.fn();
    renderWithTheme(
      <PlanActionsPanel
        selectedPlanKey="PRO"
        onSelectedPlanKeyChange={vi.fn()}
        onChangePlan={onChangePlan}
        isChangingPlan={false}
        onRequestCancel={vi.fn()}
        isCancelDisabled={false}
      />,
    );
    await user.click(screen.getByText('Change plan', { selector: 'button' }));
    expect(onChangePlan).toHaveBeenCalledTimes(1);
  });
});

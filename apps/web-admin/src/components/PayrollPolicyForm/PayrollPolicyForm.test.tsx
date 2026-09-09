import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicyForm } from './PayrollPolicyForm';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const initialValues = {
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
};

describe('PayrollPolicyForm', () => {
  it('renders prefilled values', () => {
    renderWithTheme(<PayrollPolicyForm initialValues={initialValues} isSubmitting={false} onSubmit={() => {}} />);
    expect(screen.getByDisplayValue('15')).toBeInTheDocument();
  });

  it('submits the entered values', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(<PayrollPolicyForm initialValues={initialValues} isSubmitting={false} onSubmit={handleSubmit} />);
    await user.click(screen.getByText('Save policy'));
    expect(handleSubmit).toHaveBeenCalledWith(initialValues);
  });
});

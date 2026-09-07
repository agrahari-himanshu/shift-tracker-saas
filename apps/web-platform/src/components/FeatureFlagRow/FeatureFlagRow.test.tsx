import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { FeatureFlagRow } from './FeatureFlagRow';

const flag = {
  key: 'AI_SCHEDULING' as const,
  description: 'AI-assisted schedule generation',
  defaultEnabled: false,
  override: null,
  effective: false,
};

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('FeatureFlagRow', () => {
  it('renders the flag key, description, and effective state', () => {
    renderWithTheme(<FeatureFlagRow flag={flag} onToggle={vi.fn()} isSaving={false} />);
    expect(screen.getByText('AI_SCHEDULING')).toBeInTheDocument();
    expect(screen.getByText('AI-assisted schedule generation')).toBeInTheDocument();
  });

  it('calls onToggle with the key and the new enabled value when the switch is toggled', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    renderWithTheme(<FeatureFlagRow flag={flag} onToggle={onToggle} isSaving={false} />);
    await user.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledWith('AI_SCHEDULING', true);
  });

  it('disables the switch while isSaving is true', () => {
    renderWithTheme(<FeatureFlagRow flag={flag} onToggle={vi.fn()} isSaving />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AiGenerateDialog } from './AiGenerateDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [
  { id: 'staff-1', name: 'Alex Rivera' },
  { id: 'staff-2', name: 'Jordan Lee' },
];

describe('AiGenerateDialog', () => {
  it('renders nothing when closed', () => {
    renderWithTheme(
      <AiGenerateDialog open={false} staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={() => {}} />,
    );
    expect(screen.queryByText('Generate')).not.toBeInTheDocument();
  });

  it('shows a validation error when no staff are selected on submit', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(
      <AiGenerateDialog open staffList={staffList} isSubmitting={false} onSubmit={handleSubmit} onCancel={() => {}} />,
    );
    await user.click(screen.getByText('Generate'));
    expect(await screen.findByText('Select at least one staff member')).toBeInTheDocument();
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const handleCancel = vi.fn();
    renderWithTheme(
      <AiGenerateDialog open staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={handleCancel} />,
    );
    await user.click(screen.getByText('Cancel'));
    expect(handleCancel).toHaveBeenCalled();
  });
});

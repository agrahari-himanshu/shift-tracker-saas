import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ShiftFormDialog } from './ShiftFormDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [{ id: 'staff-1', name: 'Alex Rivera' }];

describe('ShiftFormDialog', () => {
  it('renders nothing when closed', () => {
    renderWithTheme(
      <ShiftFormDialog open={false} staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={() => {}} />,
    );
    expect(screen.queryByText('Save')).not.toBeInTheDocument();
  });

  it('submits the entered values', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(
      <ShiftFormDialog
        open
        staffList={staffList}
        initialValues={{ staffId: 'staff-1', date: '2026-09-14', startTime: '09:00', endTime: '17:00' }}
        isSubmitting={false}
        onSubmit={handleSubmit}
        onCancel={() => {}}
      />,
    );
    await user.click(screen.getByText('Save'));
    expect(handleSubmit).toHaveBeenCalledWith({ staffId: 'staff-1', date: '2026-09-14', startTime: '09:00', endTime: '17:00' });
  });

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const handleCancel = vi.fn();
    renderWithTheme(
      <ShiftFormDialog open staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={handleCancel} />,
    );
    await user.click(screen.getByText('Cancel'));
    expect(handleCancel).toHaveBeenCalled();
  });
});

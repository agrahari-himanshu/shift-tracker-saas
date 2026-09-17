import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { StaffProvider } from '../../contexts/StaffContext';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { StaffManagementView } from './StaffManagementView';
import { staffService } from '../../services/staffService';
import { timeLogService } from '../../services/timeLogService';

vi.mock('../../services/staffService', () => ({
  staffService: {
    listStaff: vi.fn(),
    createStaff: vi.fn(),
    updateStaff: vi.fn(),
    deleteStaff: vi.fn(),
  },
}));

vi.mock('../../services/timeLogService', () => ({
  timeLogService: {
    listTimeLogs: vi.fn(),
    correctTimeLog: vi.fn(),
  },
}));

vi.mock('../../services/apiClient', () => ({
  wsClient: {
    on: vi.fn(),
    off: vi.fn(),
    joinRestaurant: vi.fn().mockResolvedValue(undefined),
    leaveRestaurant: vi.fn(),
  },
}));

const staffList = [
  { id: 's1', restaurantId: 'r1', companyId: 'c1', name: 'Alice', weeklyHourCap: 40, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  { id: 's2', restaurantId: 'r1', companyId: 'c1', name: 'Bob', weeklyHourCap: 30, createdAt: '2026-01-02', updatedAt: '2026-01-02' },
];

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <StaffProvider>
        <TimeLogProvider>
          <StaffManagementView restaurantId="r1" />
        </TimeLogProvider>
      </StaffProvider>
    </ThemeProvider>,
  );

describe('StaffManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (timeLogService.listTimeLogs as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  });

  it('renders the fetched staff in a table', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    renderView();
    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('opens a blank form dialog when "Add Staff" is clicked', async () => {
    const user = userEvent.setup();
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    renderView();
    await screen.findByText('Alice');

    await user.click(screen.getByRole('button', { name: /add staff/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toHaveValue('');
  });

  it('opens a prefilled form dialog when a row\'s Edit is clicked', async () => {
    const user = userEvent.setup();
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    renderView();
    await screen.findByText('Alice');

    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    await user.click(editButtons[0]);
    await screen.findByRole('dialog');
    expect(screen.getByLabelText(/name/i)).toHaveValue('Alice');
  });

  it('creating staff calls createStaff and closes the dialog', async () => {
    const user = userEvent.setup();
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.createStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList[0]);
    renderView();
    await screen.findByText('Alice');

    await user.click(screen.getByRole('button', { name: /add staff/i }));
    await screen.findByRole('dialog');
    await user.type(screen.getByLabelText(/name/i), 'Carol');
    await user.type(screen.getByLabelText(/pin/i), '9999');
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(staffService.createStaff).toHaveBeenCalledWith('r1', { name: 'Carol', pin: '9999' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deleting staff calls deleteStaff', async () => {
    const user = userEvent.setup();
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.deleteStaff as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText('Alice');

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[0]);

    await waitFor(() => expect(staffService.deleteStaff).toHaveBeenCalledWith('r1', 's1'));
  });
});

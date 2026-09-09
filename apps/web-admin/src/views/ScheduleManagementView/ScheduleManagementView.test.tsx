import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ScheduleManagementView } from './ScheduleManagementView';
import { useShiftManagement } from '../../hooks/useShiftManagement';
import { useStaffManagement } from '../../hooks/useStaffManagement';

vi.mock('../../hooks/useShiftManagement');
vi.mock('../../hooks/useStaffManagement');

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ScheduleManagementView', () => {
  it('renders the AI draft review banner when there are draft shifts', () => {
    vi.mocked(useShiftManagement).mockReturnValue({
      shifts: [],
      draftShifts: [{ id: 'shift-1' }] as never,
      isLoading: false,
      isGenerating: false,
      activeJobId: 'job-1',
      createShift: vi.fn(),
      updateShift: vi.fn(),
      deleteShift: vi.fn(),
      generateAiDraft: vi.fn(),
      publishAiDraft: vi.fn(),
      discardAiDraft: vi.fn(),
      refetch: vi.fn(),
    } as never);
    vi.mocked(useStaffManagement).mockReturnValue({
      staffList: [],
      isLoading: false,
      createStaff: vi.fn(),
      updateStaff: vi.fn(),
      deleteStaff: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<ScheduleManagementView restaurantId="rest-1" />);
    expect(screen.getByText('1 shift(s) ready to review.')).toBeInTheDocument();
  });

  it('opens the AI generate dialog when "Generate with AI" is clicked', async () => {
    vi.mocked(useShiftManagement).mockReturnValue({
      shifts: [],
      draftShifts: [],
      isLoading: false,
      isGenerating: false,
      activeJobId: null,
      createShift: vi.fn(),
      updateShift: vi.fn(),
      deleteShift: vi.fn(),
      generateAiDraft: vi.fn(),
      publishAiDraft: vi.fn(),
      discardAiDraft: vi.fn(),
      refetch: vi.fn(),
    } as never);
    vi.mocked(useStaffManagement).mockReturnValue({
      staffList: [{ id: 'staff-1', name: 'Alex Rivera' }],
      isLoading: false,
      createStaff: vi.fn(),
      updateStaff: vi.fn(),
      deleteStaff: vi.fn(),
      refetch: vi.fn(),
    } as never);

    const user = userEvent.setup();
    renderWithTheme(<ScheduleManagementView restaurantId="rest-1" />);
    await user.click(screen.getByText('Generate with AI'));
    expect(screen.getByText('Generate schedule with AI')).toBeInTheDocument();
  });
});

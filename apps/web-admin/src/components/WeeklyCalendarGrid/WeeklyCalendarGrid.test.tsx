import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';
import { getDaysOfWeek } from './dateUtils';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [{ id: 'staff-1', name: 'Alex Rivera' }];

const shift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  startTime: '2026-09-14T09:00:00.000Z',
  endTime: '2026-09-14T17:00:00.000Z',
  source: 'MANUAL' as const,
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
} as unknown as ShiftResponseDto;

describe('getDaysOfWeek', () => {
  it('returns 7 consecutive ISO dates starting from weekStartDate', () => {
    expect(getDaysOfWeek('2026-09-14')).toEqual([
      '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18', '2026-09-19', '2026-09-20',
    ]);
  });
});

describe('WeeklyCalendarGrid', () => {
  it('renders a row per staff member and a shift block for a matching shift', () => {
    renderWithTheme(
      <WeeklyCalendarGrid
        weekStartDate="2026-09-14"
        staffList={staffList}
        shifts={[shift]}
        onSlotClick={() => {}}
        onShiftClick={() => {}}
      />,
    );
    // Verify the shift block renders with the time and source badge
    expect(screen.getByText('09:00 – 17:00')).toBeInTheDocument();
    expect(screen.getByText('Manual')).toBeInTheDocument();
  });

  it('renders an empty state when there are no staff', () => {
    renderWithTheme(
      <WeeklyCalendarGrid weekStartDate="2026-09-14" staffList={[]} shifts={[]} onSlotClick={() => {}} onShiftClick={() => {}} />,
    );
    expect(screen.getByText('No staff to schedule yet.')).toBeInTheDocument();
  });

  it('calls onShiftClick when a shift block is clicked', async () => {
    const user = userEvent.setup();
    const handleShiftClick = vi.fn();
    renderWithTheme(
      <WeeklyCalendarGrid
        weekStartDate="2026-09-14"
        staffList={staffList}
        shifts={[shift]}
        onSlotClick={() => {}}
        onShiftClick={handleShiftClick}
      />,
    );
    // Click on the shift time range (which is inside the ShiftBlock)
    const shiftBlock = screen.getByText('09:00 – 17:00');
    await user.click(shiftBlock);
    expect(handleShiftClick).toHaveBeenCalledWith('shift-1');
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftBlock } from './ShiftBlock';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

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

describe('ShiftBlock', () => {
  it('renders the staff name and time range', () => {
    renderWithTheme(<ShiftBlock shift={shift} staffName="Alex Rivera" />);
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
    expect(screen.getByText('09:00 – 17:00')).toBeInTheDocument();
  });

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(<ShiftBlock shift={shift} staffName="Alex Rivera" onClick={handleClick} />);
    await user.click(screen.getByText('Alex Rivera'));
    expect(handleClick).toHaveBeenCalled();
  });
});

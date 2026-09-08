import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { EnrollmentCodeDisplay } from './EnrollmentCodeDisplay';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('EnrollmentCodeDisplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the code in large digits', () => {
    renderWithTheme(
      <EnrollmentCodeDisplay code="482913" expiresAt="2026-09-08T12:10:00.000Z" onExpire={vi.fn()} />,
    );
    expect(screen.getByText('482913')).toBeInTheDocument();
  });

  it('renders a live mm:ss countdown to expiry', () => {
    renderWithTheme(
      <EnrollmentCodeDisplay code="482913" expiresAt="2026-09-08T12:10:00.000Z" onExpire={vi.fn()} />,
    );
    expect(screen.getByText('10:00')).toBeInTheDocument();
  });

  it('calls onExpire once the countdown reaches zero', () => {
    const onExpire = vi.fn();
    renderWithTheme(<EnrollmentCodeDisplay code="482913" expiresAt="2026-09-08T12:00:03.000Z" onExpire={onExpire} />);

    expect(onExpire).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it('shows an expired state once time has run out', () => {
    renderWithTheme(
      <EnrollmentCodeDisplay code="482913" expiresAt="2026-09-08T11:59:00.000Z" onExpire={vi.fn()} />,
    );
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
  });
});

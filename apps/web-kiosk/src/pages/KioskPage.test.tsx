import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { KioskPage } from './KioskPage';
import { deviceTokenStore } from '../services/deviceTokenStore';

vi.mock('../services/deviceService', () => ({
  deviceService: { redeem: vi.fn() },
}));

describe('KioskPage', () => {
  beforeEach(() => deviceTokenStore.clear());

  it('renders the enrollment screen for a fresh, unenrolled device', () => {
    render(
      <ThemeProvider theme={theme}>
        <KioskPage />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText(/enrollment code/i)).toBeInTheDocument();
  });
});

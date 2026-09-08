import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ApiError } from '@shift-tracker/api-client';
import { DeviceProvider } from '../../contexts/DeviceContext';
import { EnrollmentView } from './EnrollmentView';
import { deviceService } from '../../services/deviceService';
import { deviceTokenStore } from '../../services/deviceTokenStore';

vi.mock('../../services/deviceService', () => ({
  deviceService: {
    redeem: vi.fn(),
  },
}));

const renderView = (onEnrolled = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <DeviceProvider>
        <EnrollmentView onEnrolled={onEnrolled} />
      </DeviceProvider>
    </ThemeProvider>,
  );

describe('EnrollmentView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deviceTokenStore.clear();
  });

  it('redeems the code and calls onEnrolled on success', async () => {
    const user = userEvent.setup();
    const onEnrolled = vi.fn();
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'd1',
      restaurantId: 'r1',
      deviceToken: 'jwt-abc',
    });
    renderView(onEnrolled);

    await user.type(screen.getByLabelText(/enrollment code/i), '482913');
    await user.click(screen.getByRole('button', { name: /connect/i }));

    await vi.waitFor(() => expect(onEnrolled).toHaveBeenCalledOnce());
    expect(deviceService.redeem).toHaveBeenCalledWith('482913');
  });

  it('shows the mapped error and allows retry when the code is already consumed', async () => {
    const user = userEvent.setup();
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This enrollment code has already been redeemed.', 409, 'ENROLLMENT_CODE_ALREADY_CONSUMED'),
    );
    renderView();

    await user.type(screen.getByLabelText(/enrollment code/i), '482913');
    await user.click(screen.getByRole('button', { name: /connect/i }));

    expect(await screen.findByText(/already used/i)).toBeInTheDocument();
    // Retry is possible: the field/button are not left disabled.
    expect(screen.getByRole('button', { name: /connect/i })).toBeEnabled();
  });
});

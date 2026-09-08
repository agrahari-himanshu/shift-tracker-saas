import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@shift-tracker/api-client';
import { httpClient } from './apiClient';
import { staffIdentityService, StaffIdentityUnavailableError } from './staffIdentityService';

vi.mock('./apiClient', () => ({
  httpClient: { post: vi.fn() },
}));

describe('staffIdentityService.identifyByPin', () => {
  it('calls POST /staff/identify with the PIN and returns the matches', async () => {
    const matches = [{ id: 's1', name: 'Jordan Lee' }];
    (httpClient.post as ReturnType<typeof vi.fn>).mockResolvedValue(matches);

    const result = await staffIdentityService.identifyByPin('1234');

    expect(httpClient.post).toHaveBeenCalledWith('/staff/identify', { pin: '1234' });
    expect(result).toEqual(matches);
  });

  it('returns an empty array when no staff match (no wrong-PIN vs. no-staff signal, by design)', async () => {
    (httpClient.post as ReturnType<typeof vi.fn>).mockResolvedValue([]);

    const result = await staffIdentityService.identifyByPin('0000');

    expect(result).toEqual([]);
  });

  it('propagates an ApiError from the backend (e.g. rate-limited) rather than masking it', async () => {
    const apiError = new ApiError('Too many requests', 429, 'RATE_LIMITED');
    (httpClient.post as ReturnType<typeof vi.fn>).mockRejectedValue(apiError);

    await expect(staffIdentityService.identifyByPin('1234')).rejects.toBe(apiError);
  });

  it('wraps a network/transport failure in StaffIdentityUnavailableError', async () => {
    (httpClient.post as ReturnType<typeof vi.fn>).mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(staffIdentityService.identifyByPin('1234')).rejects.toBeInstanceOf(StaffIdentityUnavailableError);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpClient } from './apiClient';
import { shiftService } from './shiftService';

vi.mock('./apiClient', () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('shiftService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listShifts calls GET /restaurants/:id/shifts', async () => {
    vi.mocked(httpClient.get).mockResolvedValue([]);
    await shiftService.listShifts('rest-1');
    expect(httpClient.get).toHaveBeenCalledWith('/restaurants/rest-1/shifts');
  });

  it('createShift calls POST with the body', async () => {
    const body = { staffId: 's1', startTime: '2026-09-14T09:00:00.000Z', endTime: '2026-09-14T17:00:00.000Z' };
    vi.mocked(httpClient.post).mockResolvedValue({});
    await shiftService.createShift('rest-1', body);
    expect(httpClient.post).toHaveBeenCalledWith('/restaurants/rest-1/shifts', body);
  });

  it('updateShift calls PATCH with the body', async () => {
    vi.mocked(httpClient.patch).mockResolvedValue({});
    await shiftService.updateShift('rest-1', 'shift-1', { endTime: '2026-09-14T18:00:00.000Z' });
    expect(httpClient.patch).toHaveBeenCalledWith('/restaurants/rest-1/shifts/shift-1', {
      endTime: '2026-09-14T18:00:00.000Z',
    });
  });

  it('deleteShift calls DELETE', async () => {
    vi.mocked(httpClient.delete).mockResolvedValue(undefined);
    await shiftService.deleteShift('rest-1', 'shift-1');
    expect(httpClient.delete).toHaveBeenCalledWith('/restaurants/rest-1/shifts/shift-1');
  });
});

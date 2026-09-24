import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { FeatureFlagProvider } from '../../contexts/FeatureFlagContext';
import { useFeatureFlagAdmin } from './useFeatureFlagAdmin';
import { featureFlagAdminService } from '../../services/featureFlagAdminService';

vi.mock('../../services/featureFlagAdminService', () => ({
  featureFlagAdminService: {
    list: vi.fn(),
    update: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <FeatureFlagProvider>{children}</FeatureFlagProvider>;

const flags = [
  { key: 'AI_SCHEDULING' as const, description: 'AI scheduling', defaultEnabled: false, override: null, effective: false },
  { key: 'DEVICE_AUTH_TOKENS' as const, description: 'Device auth', defaultEnabled: false, override: true, effective: true },
];

describe('useFeatureFlagAdmin', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches the effective flags for a company on mount', async () => {
    (featureFlagAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue(flags);
    const { result } = renderHook(() => useFeatureFlagAdmin('c1'), { wrapper });

    await waitFor(() => expect(result.current.flags).toHaveLength(2));
    expect(featureFlagAdminService.list).toHaveBeenCalledWith('c1');
  });

  it('setOverride() calls the service with the key and enabled value, then refetches', async () => {
    (featureFlagAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue(flags);
    (featureFlagAdminService.update as ReturnType<typeof vi.fn>).mockResolvedValue({});
    const { result } = renderHook(() => useFeatureFlagAdmin('c1'), { wrapper });
    await waitFor(() => expect(result.current.flags).toHaveLength(2));

    await act(async () => {
      await result.current.setOverride('AI_SCHEDULING', true);
    });

    expect(featureFlagAdminService.update).toHaveBeenCalledWith('c1', 'AI_SCHEDULING', { enabled: true });
    expect(featureFlagAdminService.list).toHaveBeenCalledTimes(2);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { AuthProvider } from '../../contexts/AuthContext';
import { useAuth } from './useAuth';
import { authService } from '../../services/authService';
import { getAccessToken, setAccessToken } from '../../services/tokenStore';

vi.mock('../../services/authService', () => ({
  authService: { login: vi.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

const platformAdminResponse = {
  accessToken: 'jwt-platform',
  user: { id: 'p1', email: 'admin@platform.com', emailVerifiedAt: '2026-01-01', isPlatformAdmin: true, createdAt: '2026-01-01' },
  memberships: [],
};

const nonAdminResponse = {
  accessToken: 'jwt-owner',
  user: { id: 'u1', email: 'owner@acme.com', emailVerifiedAt: '2026-01-01', isPlatformAdmin: false, createdAt: '2026-01-01' },
  memberships: [],
};

describe('useAuth (web-platform)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAccessToken(null);
  });

  it('login populates user and stores the access token when isPlatformAdmin is true', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(platformAdminResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'admin@platform.com', password: 'x' });
    });

    expect(result.current.isPlatformAdmin).toBe(true);
    expect(getAccessToken()).toBe('jwt-platform');
  });

  it('login still populates user but isPlatformAdmin is false for a non-admin account', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(nonAdminResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'x' });
    });

    expect(result.current.isPlatformAdmin).toBe(false);
  });

  it('logout clears user state and the in-memory token', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(platformAdminResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.login({ email: 'admin@platform.com', password: 'x' });
    });
    act(() => result.current.logout());

    expect(result.current.isAuthenticated).toBe(false);
    expect(getAccessToken()).toBeNull();
  });
});

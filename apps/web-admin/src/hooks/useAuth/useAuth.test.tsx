import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { AuthProvider } from '../../contexts/AuthContext';
import { useAuth } from './useAuth';
import { authService } from '../../services/authService';
import { attemptSessionRefresh, wsClient } from '../../services/apiClient';
import { getAccessToken, setAccessToken } from '../../services/tokenStore';

vi.mock('../../services/authService', () => ({
  authService: {
    signup: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerificationEmail: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

vi.mock('../../services/apiClient', () => ({
  attemptSessionRefresh: vi.fn(),
  wsClient: { connect: vi.fn(), disconnect: vi.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

const authResponse = {
  accessToken: 'jwt-abc',
  user: { id: 'u1', email: 'owner@acme.com', emailVerifiedAt: null, isPlatformAdmin: false, createdAt: '2026-01-01' },
  memberships: [{ id: 'm1', companyId: 'c1', role: 'OWNER' as const }],
};

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAccessToken(null);
  });

  it('starts unauthenticated', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('signup populates user/memberships and stores the access token in memory', async () => {
    (authService.signup as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.signup({ email: 'owner@acme.com', password: 'longenough1', companyName: 'Acme' });
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.email).toBe('owner@acme.com');
    expect(getAccessToken()).toBe('jwt-abc');
  });

  it('login populates user/memberships and stores the access token in memory', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'longenough1' });
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(getAccessToken()).toBe('jwt-abc');
  });

  it('surfaces a login failure without setting user state', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 401: Unauthorized'));
    const { result } = renderHook(() => useAuth(), { wrapper });

    await expect(
      act(async () => {
        await result.current.login({ email: 'owner@acme.com', password: 'wrong' });
      }),
    ).rejects.toThrow();

    expect(result.current.isAuthenticated).toBe(false);
  });

  it('logout clears user state and the in-memory token', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'longenough1' });
    });
    act(() => {
      result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(getAccessToken()).toBeNull();
  });

  it('login/signup connect the WS client; logout disconnects it', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'longenough1' });
    });
    expect(wsClient.connect).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.logout();
    });
    expect(wsClient.disconnect).toHaveBeenCalledTimes(1);
  });

  it('bootstrap restores user/memberships and connects WS when a session refresh succeeds', async () => {
    (attemptSessionRefresh as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isBootstrapping).toBe(true);
    await act(async () => {
      await result.current.bootstrap();
    });

    expect(result.current.isBootstrapping).toBe(false);
    expect(result.current.isAuthenticated).toBe(true);
    expect(wsClient.connect).toHaveBeenCalledTimes(1);
  });

  it('bootstrap leaves the session unauthenticated when there is no valid refresh cookie', async () => {
    (attemptSessionRefresh as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.bootstrap();
    });

    expect(result.current.isBootstrapping).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(wsClient.connect).not.toHaveBeenCalled();
  });

  it('emailVerified is false when emailVerifiedAt is null', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'longenough1' });
    });
    expect(result.current.isEmailVerified).toBe(false);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { AuthProvider } from '../contexts/AuthContext';
import { useAuth } from './useAuth';
import { authService } from '../services/authService';
import { getAccessToken, setAccessToken } from '../services/tokenStore';

vi.mock('../services/authService', () => ({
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

  it('emailVerified is false when emailVerifiedAt is null', async () => {
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.login({ email: 'owner@acme.com', password: 'longenough1' });
    });
    expect(result.current.isEmailVerified).toBe(false);
  });
});

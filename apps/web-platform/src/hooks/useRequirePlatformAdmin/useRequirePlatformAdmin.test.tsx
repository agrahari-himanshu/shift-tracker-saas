import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider } from '../../contexts/AuthContext';
import { useRequirePlatformAdmin } from './useRequirePlatformAdmin';

const navigateMock = vi.fn();

vi.mock('react-router', async () => {
  const actual = await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useNavigate: () => navigateMock };
});

function Guarded() {
  const { isAllowed } = useRequirePlatformAdmin();
  return <div>{isAllowed ? 'Allowed' : 'Redirecting'}</div>;
}

const renderGuarded = (isPlatformAdmin: boolean) =>
  render(
    <AuthProvider
      initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin, createdAt: new Date('2026-01-01') }}
    >
      <Guarded />
    </AuthProvider>,
  );

describe('useRequirePlatformAdmin', () => {
  beforeEach(() => navigateMock.mockClear());

  it('reports allowed for a platform admin user', async () => {
    renderGuarded(true);
    await waitFor(() => expect(screen.getByText('Allowed')).toBeInTheDocument());
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('redirects to /login for a non-platform-admin user (a company Owner/Manager JWT is not enough)', async () => {
    renderGuarded(false);
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true }));
  });
});

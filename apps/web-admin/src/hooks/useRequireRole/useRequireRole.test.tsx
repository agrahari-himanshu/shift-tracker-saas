import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider } from '../../contexts/AuthContext';
import { useRequireRole } from './useRequireRole';

const navigateMock = vi.fn();

vi.mock('react-router', async () => {
  const actual = await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useNavigate: () => navigateMock };
});

function Guarded() {
  const { isAllowed } = useRequireRole(['OWNER']);
  return <div>{isAllowed ? 'Allowed' : 'Redirecting'}</div>;
}

const renderGuarded = (role: 'OWNER' | null) =>
  render(
    <AuthProvider
      initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin: false, createdAt: new Date('2026-01-01') }}
      initialMemberships={role ? [{ id: 'm1', companyId: 'c1', companyName: 'Test Company', role }] : []}
    >
      <Guarded />
    </AuthProvider>,
  );

describe('useRequireRole', () => {
  beforeEach(() => navigateMock.mockClear());

  it('reports allowed and does not redirect when the user has a matching membership', async () => {
    renderGuarded('OWNER');
    await waitFor(() => expect(screen.getByText('Allowed')).toBeInTheDocument());
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('redirects to /login when the user has no matching membership', async () => {
    renderGuarded(null);
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true }));
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { CompanyProvider } from '../../contexts/CompanyContext';
import { useCompanyAdmin } from './useCompanyAdmin';
import { companyAdminService } from '../../services/companyAdminService';

vi.mock('../../services/companyAdminService', () => ({
  companyAdminService: {
    list: vi.fn(),
    suspend: vi.fn(),
    reinstate: vi.fn(),
    updatePaymentProvider: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <CompanyProvider>{children}</CompanyProvider>;

const companies = [
  { id: 'c1', name: 'Acme', slug: 'acme', status: 'ACTIVE' as const, ownerEmail: 'owner@acme.com', createdAt: '2026-01-01' },
  { id: 'c2', name: 'Beta', slug: 'beta', status: 'SUSPENDED' as const, ownerEmail: 'owner@beta.com', createdAt: '2026-01-02' },
];

describe('useCompanyAdmin', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches companies on mount', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });

    await waitFor(() => expect(result.current.companies).toHaveLength(2));
  });

  it('suspend() calls the service and refetches', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    (companyAdminService.suspend as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });
    await waitFor(() => expect(result.current.companies).toHaveLength(2));

    await act(async () => {
      await result.current.suspend('c1');
    });

    expect(companyAdminService.suspend).toHaveBeenCalledWith('c1');
    expect(companyAdminService.list).toHaveBeenCalledTimes(2);
  });

  it('reinstate() calls the service and refetches', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    (companyAdminService.reinstate as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });
    await waitFor(() => expect(result.current.companies).toHaveLength(2));

    await act(async () => {
      await result.current.reinstate('c2');
    });

    expect(companyAdminService.reinstate).toHaveBeenCalledWith('c2');
    expect(companyAdminService.list).toHaveBeenCalledTimes(2);
  });

  it('updatePaymentProvider() calls the service and refetches', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    (companyAdminService.updatePaymentProvider as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });
    await waitFor(() => expect(result.current.companies).toHaveLength(2));

    await act(async () => {
      await result.current.updatePaymentProvider('c1', 'RAZORPAY');
    });

    expect(companyAdminService.updatePaymentProvider).toHaveBeenCalledWith('c1', 'RAZORPAY');
    expect(companyAdminService.list).toHaveBeenCalledTimes(2);
  });

  it('updatePaymentProvider() surfaces a 409 as a per-company providerError instead of throwing or refetching', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    const conflictError = Object.assign(new Error('use checkout/cancel first instead'), { status: 409 });
    (companyAdminService.updatePaymentProvider as ReturnType<typeof vi.fn>).mockRejectedValue(conflictError);
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });
    await waitFor(() => expect(result.current.companies).toHaveLength(2));

    await act(async () => {
      await result.current.updatePaymentProvider('c1', 'RAZORPAY');
    });

    expect(result.current.providerErrors.c1).toBe('use checkout/cancel first instead');
    expect(companyAdminService.list).toHaveBeenCalledTimes(1);

    act(() => result.current.clearProviderError('c1'));
    expect(result.current.providerErrors.c1).toBeUndefined();
  });

  it('updatePaymentProvider() rethrows non-409 errors instead of swallowing them', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    const serverError = Object.assign(new Error('boom'), { status: 500 });
    (companyAdminService.updatePaymentProvider as ReturnType<typeof vi.fn>).mockRejectedValue(serverError);
    const { result } = renderHook(() => useCompanyAdmin(), { wrapper });
    await waitFor(() => expect(result.current.companies).toHaveLength(2));

    await expect(
      act(async () => {
        await result.current.updatePaymentProvider('c1', 'RAZORPAY');
      }),
    ).rejects.toThrow('boom');
  });
});

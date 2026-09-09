import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpClient } from './apiClient';
import { payrollPolicyService } from './payrollPolicyService';

vi.mock('./apiClient', () => ({
  httpClient: { get: vi.fn(), put: vi.fn() },
}));

const body = {
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
};

describe('payrollPolicyService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getCompanyPolicy calls GET /companies/:id/payroll-policy', async () => {
    vi.mocked(httpClient.get).mockResolvedValue({});
    await payrollPolicyService.getCompanyPolicy('company-1');
    expect(httpClient.get).toHaveBeenCalledWith('/companies/company-1/payroll-policy');
  });

  it('putCompanyPolicy calls PUT with the body', async () => {
    vi.mocked(httpClient.put).mockResolvedValue({});
    await payrollPolicyService.putCompanyPolicy('company-1', body);
    expect(httpClient.put).toHaveBeenCalledWith('/companies/company-1/payroll-policy', body);
  });

  it('getRestaurantPolicy calls GET /restaurants/:id/payroll-policy', async () => {
    vi.mocked(httpClient.get).mockResolvedValue({});
    await payrollPolicyService.getRestaurantPolicy('rest-1');
    expect(httpClient.get).toHaveBeenCalledWith('/restaurants/rest-1/payroll-policy');
  });

  it('putRestaurantPolicy calls PUT with the body', async () => {
    vi.mocked(httpClient.put).mockResolvedValue({});
    await payrollPolicyService.putRestaurantPolicy('rest-1', body);
    expect(httpClient.put).toHaveBeenCalledWith('/restaurants/rest-1/payroll-policy', body);
  });
});

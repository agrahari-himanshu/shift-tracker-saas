/**
 * Billing settings service (BILLING_FDD §9/§10, `apps/api/src/billing/billing.controller.ts`).
 * `companyId` is never sent by the client — `TenantGuard` resolves it server-side from the
 * caller's JWT, same as `payrollPolicyService`'s company-scope calls.
 */
import type {
  CancelSubscriptionRequestDto,
  CheckoutResponseDto,
  PaginatedInvoicesResponseDto,
  StartCheckoutRequestDto,
  SubscriptionResponseDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const billingService = {
  getSubscription: () => httpClient.get<SubscriptionResponseDto>('/billing/subscription'),

  listInvoices: (page: number, pageSize: number) =>
    httpClient.get<PaginatedInvoicesResponseDto>(`/billing/invoices?page=${page}&pageSize=${pageSize}`),

  startCheckout: (body: StartCheckoutRequestDto) =>
    httpClient.post<CheckoutResponseDto>('/billing/checkout', body),

  cancelSubscription: (body: CancelSubscriptionRequestDto) => httpClient.post<void>('/billing/cancel', body),
};

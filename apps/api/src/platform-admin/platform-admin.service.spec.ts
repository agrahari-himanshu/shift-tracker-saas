import { NotFoundException } from '@nestjs/common';
import { PlatformAdminService } from './platform-admin.service';

/**
 * BILLING_FDD §2/§14 (2026-09-24 revision, product decision C6) — "Enterprise custom/negotiated
 * pricing." Proves `setEnterpriseSubscription` writes a manually-managed `ENTERPRISE`
 * `Subscription` with NO live `PaymentProviderAdapter`/webhook link: `providerCustomerId`/
 * `providerSubscriptionId` stay null, while `provider` is still a real, non-fake value (the
 * company's own configured `Company.paymentProvider`) — this is the "feature-resolution test
 * proving the manually-managed enterprise subscription path works without a provider link"
 * named in the task.
 */
describe('PlatformAdminService.setEnterpriseSubscription (BILLING_FDD §2/§14, product decision C6)', () => {
  function makeService(overrides: { existingLiveSubscription?: unknown } = {}) {
    const platformPrisma = {
      company: {
        findUnique: jest.fn(async () => ({ id: 'company-1', paymentProvider: 'STRIPE' })),
      },
      plan: {
        findUniqueOrThrow: jest.fn(async () => ({ id: 'plan-enterprise', key: 'ENTERPRISE', currency: 'USD' })),
      },
    };
    const prisma = {
      subscription: {
        findFirst: jest.fn(async () => overrides.existingLiveSubscription ?? null),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'sub-new',
          ...data,
        })),
        update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => ({
          id: where.id,
          ...data,
        })),
      },
    };
    const auditLogService = {};
    const service = new PlatformAdminService(platformPrisma as any, prisma as any, auditLogService as any);
    return { service, platformPrisma, prisma };
  }

  it('creates a Subscription with no live provider link — providerCustomerId/providerSubscriptionId stay null', async () => {
    const { service, prisma } = makeService();

    const result = await service.setEnterpriseSubscription('company-1', '499.00');

    expect(prisma.subscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          providerCustomerId: null,
          providerSubscriptionId: null,
          // `provider` is still a real, known value — the company's own configured provider —
          // never faked to imply a live checkout/webhook link exists.
          provider: 'STRIPE',
          planId: 'plan-enterprise',
        }),
      }),
    );
    expect(result.id).toBe('sub-new');
    expect(result.negotiatedPriceAmount).toBe('499');
    expect(result.currency).toBe('USD');
  });

  it('updates an existing live Subscription in place rather than creating a second one (partial-unique-index precedent)', async () => {
    const { service, prisma } = makeService({ existingLiveSubscription: { id: 'sub-existing' } });

    await service.setEnterpriseSubscription('company-1', '999.00');

    expect(prisma.subscription.create).not.toHaveBeenCalled();
    expect(prisma.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-existing' },
        data: expect.objectContaining({ providerSubscriptionId: null, providerCustomerId: null }),
      }),
    );
  });

  it('404s for a nonexistent company, same as suspend/reinstate/updatePaymentProvider', async () => {
    const { service, platformPrisma } = makeService();
    platformPrisma.company.findUnique.mockResolvedValueOnce(null as never);

    await expect(service.setEnterpriseSubscription('missing-co', '100.00')).rejects.toThrow(NotFoundException);
  });
});

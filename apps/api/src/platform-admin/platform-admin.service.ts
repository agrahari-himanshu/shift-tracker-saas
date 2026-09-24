import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PlanKey, SubscriptionStatus, type PaymentProvider } from '@prisma/client';
import { PlatformPrismaService } from './platform-prisma.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LIVE_SUBSCRIPTION_STATUSES } from '../billing/billing.service';

/**
 * Every method here uses `PlatformPrismaService` (TDD §4.1) — the one Prisma client with no
 * tenant-scoping middleware attached — for genuinely cross-tenant reads/writes on `Company`
 * (which carries no `companyId` column/RLS policy of its own, so it's unaffected either way).
 * (`listAuditLog` is the exception: it delegates to the shared `AuditLogService`, which already
 * reads `AuditLog` — itself never a `TENANT_SCOPED_MODEL` — without any middleware-injected
 * `companyId` filter, so no separate platform-Prisma read is needed there.)
 *
 * `updatePaymentProvider`'s `Subscription` guard read is the one exception to "everything here
 * goes through `platformPrisma`": it is never actually cross-tenant (it always queries exactly
 * one already-known `companyId`), so it uses the regular tenant-scoped `PrismaService` wrapped
 * in `runWithTenantContext` instead — see that method's own comment for why, post the
 * `20260915010000_force_row_level_security` fix.
 */
@Injectable()
export class PlatformAdminService {
  constructor(
    private readonly platformPrisma: PlatformPrismaService,
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getCompany(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({
      where: { id: companyId },
      include: { owner: true },
    });
    if (!company) throw new NotFoundException();
    return {
      ...company,
      ownerEmail: company.owner.email,
    };
  }

  async listCompanies(status: 'ACTIVE' | 'SUSPENDED' | undefined, page: number, pageSize: number) {
    const where = status ? { status } : {};
    const [items, total] = await this.platformPrisma.$transaction([
      this.platformPrisma.company.findMany({
        where,
        include: { owner: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.platformPrisma.company.count({ where }),
    ]);
    // Map to include ownerEmail from the owner relation
    const itemsWithEmail = items.map((company) => ({
      ...company,
      ownerEmail: company.owner.email,
    }));
    return { items: itemsWithEmail, total, page, pageSize };
  }

  async suspend(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId }, include: { owner: true } });
    if (!company) throw new NotFoundException();
    const updated = await this.platformPrisma.company.update({
      where: { id: companyId },
      data: { status: 'SUSPENDED' },
      include: { owner: true },
    });
    return {
      ...updated,
      ownerEmail: updated.owner.email,
    };
  }

  async reinstate(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId }, include: { owner: true } });
    if (!company) throw new NotFoundException();
    const updated = await this.platformPrisma.company.update({
      where: { id: companyId },
      data: { status: 'ACTIVE' },
      include: { owner: true },
    });
    return {
      ...updated,
      ownerEmail: updated.owner.email,
    };
  }

  /**
   * BILLING_FDD B1 — sets the real `Company.paymentProvider` column that
   * `PaymentProviderFactory.forCompany` resolves an adapter from. Same shape as
   * `suspend`/`reinstate`: 404 if the company doesn't exist, then a direct update — no
   * shadow/derived field, this is the one real value used by billing.
   *
   * BILLING_FDD §5's 2026-09-14 revision note (product-owner): switching providers while a
   * `Subscription` is live (TRIALING/ACTIVE/PAST_DUE) AND already has a real
   * `providerSubscriptionId` would desync `BillingService`'s adapter resolution (driven by the
   * NEW `Company.paymentProvider`) from that stored id (which belongs to the OLD provider) — so
   * that combination is rejected with 409, checked after the 404-for-missing-company check.
   * A subscription with no live status, or a live one that hasn't reached checkout yet (null
   * `providerSubscriptionId`), has nothing real to desync and is allowed through.
   */
  async updatePaymentProvider(companyId: string, paymentProvider: PaymentProvider) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId }, include: { owner: true } });
    if (!company) throw new NotFoundException();
    // This read is deliberately NOT run through `platformPrisma`: `Subscription` carries a
    // `tenant_isolation` RLS policy keyed on `app.current_company_id` (unlike `Company`, which
    // has none), and `platformPrisma` connects as the same non-superuser, non-BYPASSRLS
    // `shift_tracker_app` role as everything else — since `20260915010000_force_row_level_security`
    // (TDD §4.2), that role is no longer exempt from its own tables' RLS policies. A query for
    // this specific, already-known `companyId` was never actually a cross-tenant read to begin
    // with (it's not scanning across companies the way `listCompanies` genuinely is), so the
    // fix here is to run it through the regular tenant-scoped `PrismaService` inside
    // `runWithTenantContext`, which both satisfies the RLS policy (sets
    // `app.current_company_id` via `rls-session-context.extension.ts`) and gets the ordinary
    // fail-closed `companyId` filter — not a bypass, just using the correctly-scoped client for
    // a correctly-scoped query.
    //
    // NB: the callback must be `async () => { return await ... }`, not a bare
    // `() => prisma.x.y(...)` — a non-async callback that merely returns the promise does NOT
    // reliably keep AsyncLocalStorage's context attached to that promise's continuation under
    // this Prisma version (same instability documented on `billing-event.handler.ts`'s and
    // `tenant-isolation.e2e-spec.ts`'s equivalent call sites, and on
    // `rls-session-context.extension.ts`'s interactive-`$transaction` note).
    const liveSubscriptionWithProvider = await runWithTenantContext({ companyId }, async () => {
      return await this.prisma.subscription.findFirst({
        where: {
          companyId,
          status: { in: [...LIVE_SUBSCRIPTION_STATUSES] },
          providerSubscriptionId: { not: null },
        },
      });
    });
    if (liveSubscriptionWithProvider) {
      throw new ConflictException(
        'This company has a real provider subscription to act on — switching payment providers would desync it, use checkout/cancel first instead.',
      );
    }
    const updated = await this.platformPrisma.company.update({
      where: { id: companyId },
      data: { paymentProvider },
      include: { owner: true },
    });
    return {
      ...updated,
      ownerEmail: updated.owner.email,
    };
  }

  /**
   * BILLING_FDD §2/§14 (2026-09-24 revision, product decision C6) — "Enterprise custom/
   * negotiated pricing." Creates or updates a manually-managed `ENTERPRISE` `Subscription` for
   * this company with a negotiated price, entirely outside `PaymentProviderAdapter`/webhooks
   * (§2's revision note): `provider` is set to the company's real, already-known
   * `Company.paymentProvider` (§4's original non-null decision for that field — this is not a
   * fake value, it's genuinely which provider this company is configured on), while
   * `providerCustomerId`/`providerSubscriptionId` stay `null` — the same "no real provider
   * reference, don't fake one" signal §7's nullable-ids precedent already established.
   * `BillingService.requireProviderSubscriptionId` (used by `changePlan`/`cancelSubscription`)
   * already fails closed (409) against a null `providerSubscriptionId`, so this manual
   * subscription is automatically protected from an accidental live-provider mutation with no
   * extra guard code needed here — the existing "every Subscription has a provider link"
   * assumption in that guard was checked and found to already fail safe, not silently break.
   *
   * If the company already has a live `Subscription` (TRIALING/ACTIVE/PAST_DUE), that row is
   * updated in place rather than a second one created — the partial unique index (§4) allows at
   * most one live `Subscription` per company, and switching a company onto negotiated Enterprise
   * pricing is a replacement of its current plan, not an addition.
   *
   * `currentPeriodEnd` (now + 1 year) is a real, manually-agreed annual term for this manually-
   * managed subscription — not a synthesized placeholder standing in for a value that isn't real
   * yet; a Platform Admin can update it again via a future call to this same endpoint if the
   * negotiated term changes.
   *
   * Read via `PrismaService`/`runWithTenantContext`, not `platformPrisma` — same reasoning as
   * `updatePaymentProvider`'s own `Subscription` read above: this is a single already-known
   * `companyId`, never a cross-tenant scan, and `Subscription` carries a real RLS policy
   * `platformPrisma`'s non-BYPASSRLS role is not exempt from.
   */
  async setEnterpriseSubscription(companyId: string, negotiatedPriceAmount: string) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException();

    const enterprisePlan = await this.platformPrisma.plan.findUniqueOrThrow({ where: { key: PlanKey.ENTERPRISE } });

    const subscription = await runWithTenantContext({ companyId }, async () => {
      const existingLive = await this.prisma.subscription.findFirst({
        where: { companyId, status: { in: [...LIVE_SUBSCRIPTION_STATUSES] } },
      });

      const data = {
        companyId,
        planId: enterprisePlan.id,
        provider: company.paymentProvider,
        providerCustomerId: null,
        providerSubscriptionId: null,
        negotiatedPriceAmount: new Prisma.Decimal(negotiatedPriceAmount),
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
      };

      if (existingLive) {
        return await this.prisma.subscription.update({ where: { id: existingLive.id }, data });
      }
      return await this.prisma.subscription.create({ data });
    });

    return {
      id: subscription.id,
      companyId: subscription.companyId,
      status: subscription.status,
      negotiatedPriceAmount: subscription.negotiatedPriceAmount!.toString(),
      currency: enterprisePlan.currency,
    };
  }

  /**
   * `GET /platform/audit-log` — cross-tenant, platform-admin-only exception (TDD §4.1/§13.3).
   * Delegates the actual query to `AuditLogService.listAcrossTenants` rather than writing new
   * query/pagination logic here, mirroring `CompaniesService.listAuditLog`'s shape.
   */
  async listAuditLog(filters: { companyId?: string; entityType?: string }, page: number, pageSize: number) {
    return this.auditLogService.listAcrossTenants(filters, page, pageSize);
  }
}

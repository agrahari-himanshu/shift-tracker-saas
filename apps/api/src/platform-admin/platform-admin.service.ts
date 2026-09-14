import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PaymentProvider } from '@prisma/client';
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
   * `GET /platform/audit-log` — cross-tenant, platform-admin-only exception (TDD §4.1/§13.3).
   * Delegates the actual query to `AuditLogService.listAcrossTenants` rather than writing new
   * query/pagination logic here, mirroring `CompaniesService.listAuditLog`'s shape.
   */
  async listAuditLog(filters: { companyId?: string; entityType?: string }, page: number, pageSize: number) {
    return this.auditLogService.listAcrossTenants(filters, page, pageSize);
  }
}

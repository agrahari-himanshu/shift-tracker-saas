import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { PaymentProviderFactory } from './payment-provider.factory';
import { BillingPlanContextResolver } from './billing-plan-context.resolver';
import type { PlanKey, SubscriptionStatus } from '@prisma/client';
import type { PlanContext } from '../feature-flags/plan-context.resolver';
import { computeDunningStatus, type DunningStatus } from './billing-dunning.util';

export const LIVE_SUBSCRIPTION_STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE'] as const;

/**
 * BILLING_FDD §9 — orchestrates plan lifecycle actions against whichever
 * `PaymentProviderAdapter` `PaymentProviderFactory` resolves for the company in question
 * (BILLING_FDD §5, Phase B1's per-company provider selection). Never imports the Stripe/
 * Razorpay SDK directly, and never hardcodes a single adapter — only goes through the factory.
 *
 * Deliberately does NOT write `Subscription`/`Invoice` rows on `changePlan`/`cancelSubscription`
 * here: per BILLING_FDD §7, those mutations happen once the provider confirms via a webhook
 * (`Subscription.planId updates once the provider confirms, effective per the adapter-returned
 * effectiveAt`) — that webhook → BullMQ → DB-write pipeline is Phase B2, explicitly out of
 * scope for B0/B1. This service's job here is the provider-facing half of that flow only.
 */
@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerFactory: PaymentProviderFactory,
    private readonly planContextResolver: BillingPlanContextResolver
  ) {}

  /** Thin pass-through so callers outside `feature-flags` can ask "what plan is this company on" without reaching for the token directly. */
  getActivePlanContext(companyId: string): Promise<PlanContext> {
    return this.planContextResolver.getActivePlanContext(companyId);
  }

  /**
   * BILLING_FDD §8 / Phase B4 — the single canonical place `dunningStatus` is derived. Delegates
   * to `computeDunningStatus` (`billing-dunning.util.ts`) rather than any caller inlining a
   * `status === 'PAST_DUE'` check itself — see that file's doc comment for exactly what §8 does
   * and does not specify.
   */
  getDunningStatus(subscription: { status: SubscriptionStatus }): DunningStatus {
    return computeDunningStatus(subscription);
  }

  /**
   * BILLING_FDD §9/§10 — backs `GET /billing/subscription`. Returns the company's most recent
   * `Subscription` row verbatim, including its `plan` relation — deliberately NOT filtered to
   * `LIVE_SUBSCRIPTION_STATUSES` (unlike `findLiveSubscriptionOrThrow`), since a lapsed/
   * `CANCELED` subscription is still the real, current state of the company's billing and must
   * be shown as such rather than synthesized into a substitute "on FREE" row (BILLING_FDD §8's
   * `SUBSCRIPTION_CANCELED` handling never rewrites `planId` — the row keeps pointing at the
   * last-paid plan with `status=CANCELED`; "one real value per record, never hidden," FDD §1/§6).
   *
   * Usage counts (`restaurantCount`/`staffCount`) are plain row counts against the same
   * tenant-scoped models every other module counts against — not a new limit mechanism.
   */
  async getSubscriptionSummary(companyId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    if (!subscription) {
      throw new NotFoundException('No subscription found for this company.');
    }

    const [restaurantCount, staffCount] = await Promise.all([
      this.prisma.restaurant.count({ where: { companyId, isDeleted: false } }),
      this.prisma.staff.count({ where: { companyId, isDeleted: false } }),
    ]);

    return { subscription, restaurantCount, staffCount };
  }

  /** BILLING_FDD §4/§9 — backs `GET /billing/invoices`. Mirrors `CompaniesService.listMembers`'s pagination shape (skip/take + count in one `$transaction`). */
  async listInvoices(companyId: string, page: number, pageSize: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where: { companyId },
        orderBy: { issuedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.invoice.count({ where: { companyId } }),
    ]);
    return { items, total, page, pageSize };
  }

  async startCheckout(companyId: string, planKey: PlanKey): Promise<{ checkoutUrl: string }> {
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
    });
    const plan = await this.prisma.plan.findUniqueOrThrow({
      where: { key: planKey },
    });
    return this.providerFactory.forCompany(company).createCheckoutSession(company, plan);
  }

  /**
   * Returns `{ id: subscription.id }` (rather than `void`) so `BillingController`'s
   * `@Audit({ entityIdFrom: 'response' })` (BILLING_FDD §8's 2026-09-14 revision note) has a
   * real `Subscription.id` to resolve the `AuditLog` row's `entityId` from — without it,
   * `AuditLogInterceptor.resolveEntityId` finds nothing and its `if (entityId)` guard silently
   * skips writing the row entirely, defeating the audited-at-request-time decision. The provider
   * mutation itself is still the only side effect that matters here; the DB is never written to
   * (BILLING_FDD §7 — that happens once the provider confirms via webhook).
   */
  async cancelSubscription(companyId: string, atPeriodEnd: boolean): Promise<{ id: string }> {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const subscription = await this.findLiveSubscriptionOrThrow(companyId);
    const providerSubscriptionId = this.requireProviderSubscriptionId(subscription.providerSubscriptionId);
    await this.providerFactory.forCompany(company).cancelSubscription(providerSubscriptionId, atPeriodEnd);
    return { id: subscription.id };
  }

  async changePlan(companyId: string, newPlanKey: PlanKey): Promise<{ effectiveAt: Date }> {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const subscription = await this.findLiveSubscriptionOrThrow(companyId);
    const providerSubscriptionId = this.requireProviderSubscriptionId(subscription.providerSubscriptionId);
    const newPlan = await this.prisma.plan.findUniqueOrThrow({
      where: { key: newPlanKey },
    });
    // `subscription.plan` (the plan *before* this change) is required by
    // `PaymentProviderAdapter.changePlan`'s `currentPlan` param — see that interface's doc
    // comment (BILLING_FDD §5's 2026-09-14 revision note): `RazorpayAdapter` needs it to
    // determine upgrade vs. downgrade.
    return this.providerFactory
      .forCompany(company)
      .changePlan(providerSubscriptionId, subscription.plan, newPlan);
  }

  /**
   * BILLING_FDD §7's 2026-09-14 revision note (product-owner) — a `null` `providerSubscriptionId`
   * means "no real provider subscription to act on" (true for a FREE or not-yet-checked-out
   * company's `Subscription` row), never a placeholder to forward anyway. Fail-closed (TDD
   * §4.1's precedent): the correct path for such a company to reach a paid plan is
   * `startCheckout`, not `changePlan`/`cancelSubscription`.
   */
  private requireProviderSubscriptionId(providerSubscriptionId: string | null): string {
    if (!providerSubscriptionId) {
      throw new ConflictException('This company has no real provider subscription to act on yet — use checkout instead.');
    }
    return providerSubscriptionId;
  }

  private async findLiveSubscriptionOrThrow(companyId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId, status: { in: [...LIVE_SUBSCRIPTION_STATUSES] } },
      // `changePlan` needs `plan` (the current plan) to pass as the adapter's `currentPlan`
      // param — included here rather than as a second query since every live subscription
      // has exactly one `Plan` relation already loaded for free.
      include: { plan: true },
    });
    // 404, never 403/500 — this is "does this company have anything to act on", not an
    // authorization check (TDD §4.3's existence-disclosure rule doesn't apply cross-tenant
    // here, but the same "don't leak internals, return a clean 404" shape does).
    if (!subscription) {
      throw new NotFoundException('No active subscription for this company.');
    }
    return subscription;
  }
}

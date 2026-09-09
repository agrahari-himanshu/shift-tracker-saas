import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { PAYMENT_PROVIDER_ADAPTER, PaymentProviderAdapter } from './payment-provider.adapter';
import { BillingPlanContextResolver } from './billing-plan-context.resolver';
import type { PlanKey } from '@prisma/client';
import type { PlanContext } from '../feature-flags/plan-context.resolver';

const LIVE_SUBSCRIPTION_STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE'] as const;

/**
 * BILLING_FDD §9 — orchestrates plan lifecycle actions against whichever
 * `PaymentProviderAdapter` is registered under `PAYMENT_PROVIDER_ADAPTER`. Never imports the
 * Stripe/Razorpay SDK directly (BILLING_FDD §5) — only this interface.
 *
 * Deliberately does NOT write `Subscription`/`Invoice` rows on `changePlan`/`cancelSubscription`
 * here: per BILLING_FDD §7, those mutations happen once the provider confirms via a webhook
 * (`Subscription.planId updates once the provider confirms, effective per the adapter-returned
 * effectiveAt`) — that webhook → BullMQ → DB-write pipeline is Phase B2, explicitly out of
 * scope for B0. This service's job here is the provider-facing half of that flow only.
 */
@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER_ADAPTER)
    private readonly adapter: PaymentProviderAdapter,
    private readonly planContextResolver: BillingPlanContextResolver
  ) {}

  /** Thin pass-through so callers outside `feature-flags` can ask "what plan is this company on" without reaching for the token directly. */
  getActivePlanContext(companyId: string): Promise<PlanContext> {
    return this.planContextResolver.getActivePlanContext(companyId);
  }

  async startCheckout(companyId: string, planKey: PlanKey): Promise<{ checkoutUrl: string }> {
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
    });
    const plan = await this.prisma.plan.findUniqueOrThrow({
      where: { key: planKey },
    });
    return this.adapter.createCheckoutSession(company, plan);
  }

  async cancelSubscription(companyId: string, atPeriodEnd: boolean): Promise<void> {
    const subscription = await this.findLiveSubscriptionOrThrow(companyId);
    await this.adapter.cancelSubscription(subscription.providerSubscriptionId, atPeriodEnd);
  }

  async changePlan(companyId: string, newPlanKey: PlanKey): Promise<{ effectiveAt: Date }> {
    const subscription = await this.findLiveSubscriptionOrThrow(companyId);
    const newPlan = await this.prisma.plan.findUniqueOrThrow({
      where: { key: newPlanKey },
    });
    return this.adapter.changePlan(subscription.providerSubscriptionId, newPlan);
  }

  private async findLiveSubscriptionOrThrow(companyId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId, status: { in: [...LIVE_SUBSCRIPTION_STATUSES] } },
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

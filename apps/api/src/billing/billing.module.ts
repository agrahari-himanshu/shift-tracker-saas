import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { PAYMENT_PROVIDER_ADAPTER } from './payment-provider.adapter';
import { StripeAdapter } from './stripe.adapter';
import { BillingPlanContextResolver } from './billing-plan-context.resolver';
import { BillingService } from './billing.service';

/**
 * BILLING_FDD §9 (Phase B0). Single-provider for now — `StripeAdapter` is registered directly
 * under `PAYMENT_PROVIDER_ADAPTER`; Phase B1's `PaymentProviderFactory` (per-company provider
 * selection) replaces this direct binding, it is not built here.
 *
 * `BillingPlanContextResolver` is exported so it satisfies `feature-flags`'s
 * `PlanContextResolver` interface, but this module is NOT wired into `AppModule`'s
 * `FeatureFlagsModule` provider for `PLAN_CONTEXT_RESOLVER` yet — see the Phase B0 handoff
 * report for why that swap (replacing `NoopPlanContextResolver`) is deliberately deferred
 * rather than done as a side effect of this schema/adapter change.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    { provide: PAYMENT_PROVIDER_ADAPTER, useClass: StripeAdapter },
    BillingPlanContextResolver,
    BillingService,
  ],
  exports: [BillingService, BillingPlanContextResolver, PAYMENT_PROVIDER_ADAPTER],
})
export class BillingModule {}

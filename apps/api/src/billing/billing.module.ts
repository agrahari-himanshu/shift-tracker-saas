import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { PrismaModule } from '../common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StripeAdapter, RazorpayAdapter } from '@shift-tracker/payment-providers';
import { PaymentProviderFactory } from './payment-provider.factory';
import { BillingPlanContextResolver } from './billing-plan-context.resolver';
import { BillingService } from './billing.service';
import { CompanyCreatedListener } from './company-created.listener';
import { BillingWebhooksController } from './billing-webhooks.controller';
import { BillingController } from './billing.controller';
import { BILLING_EVENT_HANDLERS, BillingEventProcessor } from '@shift-tracker/queue';
import { BillingEventHandler } from './billing-event.handler';

/**
 * BILLING_FDD §9 (Phase B1). Per-company provider selection: `StripeAdapter`/`RazorpayAdapter`
 * are both registered directly (each is its own concrete provider, not bound under the old
 * single `PAYMENT_PROVIDER_ADAPTER` token), and `PaymentProviderFactory` resolves the correct
 * one per-company from `Company.paymentProvider` (BILLING_FDD §5). `BillingService` and
 * `CompanyCreatedListener` depend on the factory, never a single injected adapter.
 *
 * `BillingPlanContextResolver` is exported so it satisfies `feature-flags`'s
 * `PlanContextResolver` interface, but this module is still NOT wired into `AppModule`'s
 * `FeatureFlagsModule` provider for `PLAN_CONTEXT_RESOLVER` — that swap (replacing
 * `NoopPlanContextResolver`) remains deliberately deferred, unrelated to this module being
 * imported into `AppModule` (2026-09-14) so `CompanyCreatedListener` actually runs on signup.
 */
@Module({
  // CacheModule: `RateLimiterService`'s Redis-backed `throttle:billing-webhook:<provider>`
  // counter (`BillingWebhooksController`) and `BillingEventHandler`'s `RedisService`/
  // `FeatureFlagCacheService` use (trial-expiry-notified idempotency marker, feature-flag
  // cache invalidation on lapse). NotificationsModule: `NotificationsService`, reused as-is
  // for the 'trial-will-end'/'invoice-payment-failed' templates (BILLING_FDD §7/§8, Phase B2)
  // rather than a second billing-owned email mechanism. AuthModule: provides
  // JwtAuthGuard/TenantGuard/RolesGuard/AuthorizationService for `BillingController`'s guard
  // stack (Phase B3) — same reason `RestaurantsModule`/`CompaniesModule` import it.
  imports: [PrismaModule, CacheModule, NotificationsModule, ConfigModule, AuthModule],
  controllers: [BillingWebhooksController, BillingController],
  providers: [
    StripeAdapter,
    RazorpayAdapter,
    PaymentProviderFactory,
    BillingPlanContextResolver,
    BillingService,
    CompanyCreatedListener,
    BillingEventHandler,
    { provide: BILLING_EVENT_HANDLERS, useExisting: BillingEventHandler },
    BillingEventProcessor,
    RateLimiterService,
  ],
  exports: [BillingService, BillingPlanContextResolver, PaymentProviderFactory, BillingEventProcessor],
})
export class BillingModule {}

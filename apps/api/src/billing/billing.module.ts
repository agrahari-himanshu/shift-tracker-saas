import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { PrismaModule } from '../common/prisma/prisma.module';
import { PrismaService } from '../common/prisma/prisma.service';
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
import { BillingWebhookService, BILLING_WEBHOOK_SERVICE_STRIPE, BILLING_WEBHOOK_SERVICE_RAZORPAY } from '@shift-tracker/webhooks';
import { PinoLogger } from 'nestjs-pino';

/**
 * BILLING_FDD §9 (Phase B1). Per-company provider selection: `StripeAdapter`/`RazorpayAdapter`
 * are both registered directly (each is its own concrete provider, not bound under the old
 * single `PAYMENT_PROVIDER_ADAPTER` token), and `PaymentProviderFactory` resolves the correct
 * one per-company from `Company.paymentProvider` (BILLING_FDD §5). `BillingService` and
 * `CompanyCreatedListener` depend on the factory, never a single injected adapter.
 *
 * `BillingPlanContextResolver` is exported so it satisfies `feature-flags`'s
 * `PlanContextResolver` interface, and IS now wired in as the real `PLAN_CONTEXT_RESOLVER`
 * implementation — not from this module directly (this module never imports `feature-flags`),
 * but via `../common/plan-context-resolver.module.ts`, the small composition module
 * `FeatureFlagsModule` imports specifically to obtain this binding without either bounded
 * context importing the other's concrete classes (TDD §7.1).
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
    // Per-provider `BillingWebhookService` instances (BILLING_FDD §6's "two routes, one per
    // provider" design — see `BillingWebhookService`'s own doc comment for why a single,
    // per-company-resolved instance via `PaymentProviderFactory` is the wrong tool here). Not
    // `@Injectable()`-decorated (plain `BaseWebhookService` subclass, per
    // `@shift-tracker/webhooks`'s doc comment on staying framework-agnostic), so each is wired
    // up via a `useFactory` custom provider, mirroring `BILLING_EVENT_HANDLERS`'s DI-token
    // pattern already used elsewhere in this module.
    {
      provide: BILLING_WEBHOOK_SERVICE_STRIPE,
      inject: [StripeAdapter, PrismaService, BillingEventProcessor, PinoLogger],
      useFactory: (
        adapter: StripeAdapter,
        prisma: PrismaService,
        billingEventProcessor: BillingEventProcessor,
        logger: PinoLogger,
      ) => new BillingWebhookService('STRIPE', adapter, prisma, billingEventProcessor, logger),
    },
    {
      provide: BILLING_WEBHOOK_SERVICE_RAZORPAY,
      inject: [RazorpayAdapter, PrismaService, BillingEventProcessor, PinoLogger],
      useFactory: (
        adapter: RazorpayAdapter,
        prisma: PrismaService,
        billingEventProcessor: BillingEventProcessor,
        logger: PinoLogger,
      ) => new BillingWebhookService('RAZORPAY', adapter, prisma, billingEventProcessor, logger),
    },
  ],
  exports: [BillingService, BillingPlanContextResolver, PaymentProviderFactory, BillingEventProcessor],
})
export class BillingModule {}

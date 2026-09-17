import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { BillingPlanContextResolver } from '../billing/billing-plan-context.resolver';
import { PLAN_CONTEXT_RESOLVER } from '../feature-flags/plan-context.resolver';

/**
 * The one place that is allowed to know about both `feature-flags` and `billing` — a small
 * composition module, not owned by either bounded context. TDD §7.1: `feature-flags` depends
 * only on its own `PLAN_CONTEXT_RESOLVER` token/interface and must never import `billing`
 * directly, so the binding of that token to billing's concrete `BillingPlanContextResolver`
 * lives here rather than inside `feature-flags/feature-flags.module.ts` or
 * `billing/billing.module.ts`.
 *
 * `FeatureFlagsModule` imports this module (not `BillingModule` itself) to obtain
 * `PLAN_CONTEXT_RESOLVER`. `useExisting` aliases the token to the same
 * `BillingPlanContextResolver` instance `BillingModule` already provides/exports, rather than
 * constructing a second instance via `useClass`.
 *
 * No circular-DI concern here: this module depends on `BillingModule`, and `BillingModule` has
 * no dependency (direct or transitive, verified against `AuthModule`/`NotificationsModule`/
 * `RestaurantManagerModule`/`CacheModule`) back on this module or on `FeatureFlagsModule` — the
 * dependency graph is a one-directional `FeatureFlagsModule -> PlanContextResolverModule ->
 * BillingModule`, not a cycle, so no `forwardRef` is needed.
 */
@Module({
  imports: [BillingModule],
  providers: [{ provide: PLAN_CONTEXT_RESOLVER, useExisting: BillingPlanContextResolver }],
  exports: [PLAN_CONTEXT_RESOLVER],
})
export class PlanContextResolverModule {}

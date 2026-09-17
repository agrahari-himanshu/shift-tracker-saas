import { Module } from '@nestjs/common';
import { CacheModule } from '@shift-tracker/cache';
import { AuthModule } from '../auth/auth.module';
import { PlanContextResolverModule } from '../common/plan-context-resolver.module';
import { FeatureFlagService } from './feature-flag.service';
import { FeatureFlagGuard } from './feature-flag.guard';
import { FeatureFlagsController } from './feature-flags.controller';

@Module({
  // `feature-flags` depends only on the `PLAN_CONTEXT_RESOLVER` token/interface (TDD §7.1) — it
  // never imports `billing`'s concrete classes. The actual binding of that token to billing's
  // `BillingPlanContextResolver` is composed in `PlanContextResolverModule`
  // (`../common/plan-context-resolver.module.ts`), a small composition-root module that is the
  // one place allowed to know about both sides. This module just imports that provider.
  imports: [AuthModule, CacheModule, PlanContextResolverModule],
  controllers: [FeatureFlagsController],
  providers: [FeatureFlagService, FeatureFlagGuard],
  // Re-exporting `PlanContextResolverModule` itself (rather than the bare `PLAN_CONTEXT_RESOLVER`
  // token) is required here: Nest only allows a module to export a provider that is part of its
  // own `providers` array — since the token is actually bound inside the imported
  // `PlanContextResolverModule`, not this module, re-exporting the whole module is how consumers
  // of `FeatureFlagsModule` still transitively get `PLAN_CONTEXT_RESOLVER`.
  exports: [FeatureFlagService, FeatureFlagGuard, PlanContextResolverModule],
})
export class FeatureFlagsModule {}

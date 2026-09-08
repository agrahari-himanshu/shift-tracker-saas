import { Module } from '@nestjs/common';
import { CacheModule } from '@shift-tracker/cache';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagService } from './feature-flag.service';
import { FeatureFlagGuard } from './feature-flag.guard';
import { FeatureFlagsController } from './feature-flags.controller';
import { PLAN_CONTEXT_RESOLVER, NoopPlanContextResolver } from './plan-context.resolver';

@Module({
  imports: [AuthModule, CacheModule],
  controllers: [FeatureFlagsController],
  providers: [
    FeatureFlagService,
    FeatureFlagGuard,
    // Pre-billing (core Phases 1-7): billing doesn't exist yet, so this is the registered
    // provider for PLAN_CONTEXT_RESOLVER (TDD §7.1). Once billing ships it registers the real
    // implementation under this same token.
    { provide: PLAN_CONTEXT_RESOLVER, useClass: NoopPlanContextResolver },
  ],
  exports: [FeatureFlagService, FeatureFlagGuard, PLAN_CONTEXT_RESOLVER],
})
export class FeatureFlagsModule {}

import { SetMetadata } from '@nestjs/common';

export const REQUIRES_FEATURE_KEY = 'requiresFeature';

/** TDD §7.2/§5 — gates a route on `FeatureFlagService.isEnabled`, never an inline check. */
export const RequiresFeature = (key: string) => SetMetadata(REQUIRES_FEATURE_KEY, key);

/**
 * Feature-flag DTO shapes (TDD §3 `Feature`/`CompanyFeatureFlag`, §7). Written and
 * managed exclusively through `web-platform` — never surfaced in `web-admin`
 * (FDD §5's platform-controlled-and-invisible model).
 */

export type FeatureKey = 'AI_SCHEDULING' | 'DEVICE_AUTH_TOKENS' | 'PAYROLL_ADJUSTMENTS';

/** One row of `GET /platform/companies/:id/feature-flags` — catalog default + override, resolved. */
export interface CompanyFeatureFlagResponseDto {
  key: FeatureKey;
  description: string;
  defaultEnabled: boolean;
  /** null = no company-specific override row exists; the effective value falls back to the default. */
  override: boolean | null;
  effective: boolean;
}

export interface UpdateFeatureFlagRequestDto {
  enabled: boolean;
}

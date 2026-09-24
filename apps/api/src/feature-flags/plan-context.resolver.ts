/**
 * TDD §7.1 — `feature-flags` depends only on this interface, never on `billing` directly.
 * `billing` (Phase B0) will satisfy this interface; `feature-flags` never imports it.
 */
export interface PlanLimits {
  maxRestaurants?: number;
  maxStaffPerRestaurant?: number;
  /**
   * BILLING_FDD §14 (2026-09-24, product decision C6) — plan-tiered AI-generation quota.
   * `undefined` means this plan has no cap (e.g. ENTERPRISE), never "0" — same "don't collapse
   * absence into a number" discipline `maxRestaurants`/`maxStaffPerRestaurant` already follow.
   */
  aiGenerationsPerMonth?: number;
}

export interface PlanContext {
  /** false only pre-billing or if a company somehow resolves to no plan at all. */
  hasActivePlan: boolean;
  /** Meaningful only when hasActivePlan is true — an active plan with [] genuinely grants nothing. */
  featureKeys: string[];
  limits: PlanLimits;
}

export interface PlanContextResolver {
  getActivePlanContext(companyId: string): Promise<PlanContext>;
}

export const PLAN_CONTEXT_RESOLVER = Symbol('PLAN_CONTEXT_RESOLVER');

/** Registered by FeatureFlagsModule for core Phases 1-7, before `billing` exists (TDD §7.1). */
export class NoopPlanContextResolver implements PlanContextResolver {
  async getActivePlanContext(): Promise<PlanContext> {
    return { hasActivePlan: false, featureKeys: [], limits: {} };
  }
}

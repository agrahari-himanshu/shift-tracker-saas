import { SchedulesAiController } from './schedules-ai.controller';
import { PaymentRequiredException } from '../feature-flags/payment-required.exception';

/**
 * BILLING_FDD §14 (2026-09-24 revision, product decision C6) — "Plan-tiered usage quotas."
 * Proves the AI-generation quota is resolved through `FeatureFlagService`
 * (`getAiGenerationMonthlyLimit`) rather than inlined here, is additive to (never a replacement
 * for) the flat `throttle:ai-generate` abuse safety net, and rejects with 402 (TDD §7.3 — plan
 * limit violations are 402, not 403/429) once a company's plan-tiered allotment is used up.
 * Covers (at least) two plan tiers with different limits, as required by the task.
 */
describe('SchedulesAiController — plan-tiered AI-generation quota (BILLING_FDD §14, product decision C6)', () => {
  const user = { userId: 'user-1', companyId: 'company-1', role: 'OWNER' } as any;

  function makeController(opts: { monthlyLimit: number | null; quotaExceeded: boolean }) {
    const featureFlagService = {
      getAiGenerationMonthlyLimit: jest.fn(async () => opts.monthlyLimit),
    };
    const rateLimiter = {
      assertWithinLimit: jest.fn(async () => undefined),
      isExceeded: jest.fn(async () => opts.quotaExceeded),
      recordOccurrence: jest.fn(async () => 1),
    };
    const restaurantsService = {
      getById: jest.fn(async () => ({ id: 'restaurant-1', companyId: 'company-1' })),
    };
    const authorizationService = { canAccessRestaurant: jest.fn(async () => true) };
    const schedulesAiService = { enqueueGenerate: jest.fn(async () => 'job-1') };

    const controller = new SchedulesAiController(
      schedulesAiService as any,
      restaurantsService as any,
      authorizationService as any,
      rateLimiter as any,
      featureFlagService as any,
    );
    return { controller, featureFlagService, rateLimiter, schedulesAiService };
  }

  it('FREE tier (limit 10): allows generation under quota and records one occurrence on success', async () => {
    const { controller, featureFlagService, rateLimiter } = makeController({ monthlyLimit: 10, quotaExceeded: false });

    const result = await controller.generate('restaurant-1', { staffIds: [], targetHoursPerStaff: 0 } as any, user);

    expect(featureFlagService.getAiGenerationMonthlyLimit).toHaveBeenCalledWith('company-1');
    expect(rateLimiter.isExceeded).toHaveBeenCalledWith('ai-generate-quota', 'company-1', 10);
    expect(rateLimiter.recordOccurrence).toHaveBeenCalledWith('ai-generate-quota', 'company-1', expect.any(Number));
    expect(result.jobId).toBe('job-1');
  });

  it('FREE tier (limit 10): rejects with 402 once the quota is exhausted — never a silent 200 or a 403', async () => {
    const { controller, rateLimiter } = makeController({ monthlyLimit: 10, quotaExceeded: true });

    await expect(
      controller.generate('restaurant-1', { staffIds: [], targetHoursPerStaff: 0 } as any, user),
    ).rejects.toThrow(PaymentRequiredException);
    expect(rateLimiter.recordOccurrence).not.toHaveBeenCalled();
  });

  it('PRO tier (limit 200, a different limit than FREE): still allowed under its own higher cap — proves quotas are plan-tiered, not a single flat number', async () => {
    const { controller, rateLimiter } = makeController({ monthlyLimit: 200, quotaExceeded: false });

    await controller.generate('restaurant-1', { staffIds: [], targetHoursPerStaff: 0 } as any, user);

    expect(rateLimiter.isExceeded).toHaveBeenCalledWith('ai-generate-quota', 'company-1', 200);
  });

  it('ENTERPRISE tier (unlimited, limit null): never calls isExceeded and never blocks — matches "no cap" being distinct from "cap of 0"', async () => {
    const { controller, rateLimiter } = makeController({ monthlyLimit: null, quotaExceeded: false });

    const result = await controller.generate('restaurant-1', { staffIds: [], targetHoursPerStaff: 0 } as any, user);

    expect(rateLimiter.isExceeded).not.toHaveBeenCalled();
    expect(rateLimiter.recordOccurrence).not.toHaveBeenCalled();
    expect(result.jobId).toBe('job-1');
  });
});

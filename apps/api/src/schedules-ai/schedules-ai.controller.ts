import { Body, Controller, NotFoundException, Param, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  AiScheduleJobResponseDto,
  GenerateAiScheduleRequestDto,
  PublishAiScheduleResponseDto,
} from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { RequiresFeature } from '../feature-flags/requires-feature.decorator';
import { FeatureFlagGuard } from '../feature-flags/feature-flag.guard';
import { FeatureFlagService } from '../feature-flags/feature-flag.service';
import { PaymentRequiredException } from '../feature-flags/payment-required.exception';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { SchedulesAiService } from './schedules-ai.service';

/**
 * SchedulesAiController — TDD §5/§11 (implements FDD §8.5).
 *
 * `POST .../ai-generate` returns `{ jobId }` immediately (never blocks on the Gemini call);
 * `jobId` is minted as the batch's `Shift.draftBatchId` (see `SchedulesAiService.enqueueGenerate`
 * / `AiScheduleProcessor.enqueueGenerate`'s doc comments), so `POST .../ai-generate/:jobId/publish`
 * can address the exact same batch with no second lookup table.
 *
 * Generation is deliberately NOT wrapped in `AuditLogInterceptor`/`@Audit(...)` — no `Shift` row
 * exists yet when this handler returns (the batch is written asynchronously by
 * `AiScheduleHandler.runGenerate`), so there is nothing yet to audit at this point; the
 * handler itself calls `AuditLogService.record(...)` directly once the batch is actually
 * written, mirroring `AbandonedShiftHandler`'s system-initiated-write pattern. Publish DOES go
 * through the interceptor — it's a real, synchronous write this handler performs.
 */
@ApiTags('schedules-ai')
@ApiBearerAuth('access-token')
@Controller('restaurants/:id/schedules')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class SchedulesAiController {
  constructor(
    private readonly schedulesAiService: SchedulesAiService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
    private readonly rateLimiter: RateLimiterService,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  /**
   * BILLING_FDD §14 (2026-09-24, product decision C6) — plan-tiered quota, additive to (never
   * replacing) the flat `throttle:ai-generate` abuse safety net below. `null` limit means
   * unlimited for this company (`FeatureFlagService.getAiGenerationMonthlyLimit`'s doc comment).
   * Uses the same Redis-backed counter primitive as the abuse limiter
   * (`RateLimiterService`/`RateLimitCacheService`) but under its own key/window — a plan quota
   * and an abuse safety net are different entitlement concerns (402 vs. 429) and must not share
   * a counter. `isExceeded` (peek, non-incrementing) gates the request; the counter is only
   * incremented once the request is actually accepted, via `recordOccurrence` at the end of
   * `generate`. A 30-day rolling window is a documented approximation of "per calendar month",
   * the same "fixes the key pattern but not a load-bearing exact boundary" posture TDD §12
   * already takes for `throttle:ai-generate`'s own 10/24h default.
   */
  private static readonly AI_QUOTA_WINDOW_SECONDS = 30 * 24 * 60 * 60;

  private async assertWithinPlanQuota(companyId: string): Promise<number | null> {
    const monthlyLimit = await this.featureFlagService.getAiGenerationMonthlyLimit(companyId);
    if (monthlyLimit === null) return null;
    const exceeded = await this.rateLimiter.isExceeded('ai-generate-quota', companyId, monthlyLimit);
    if (exceeded) {
      throw new PaymentRequiredException(
        `This company's plan allows ${monthlyLimit} AI schedule generations per month, and that limit has been reached.`,
      );
    }
    return monthlyLimit;
  }

  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) {
        throw new NotFoundException();
      }
    }
  }

  /**
   * POST /restaurants/:id/schedules/ai-generate — TDD §5/§11.
   * `@RequiresFeature('AI_SCHEDULING')`: "whether a company can turn this on at all is itself
   * feature-flag gated" (FDD §5/§8.5), never an inline check.
   * Rate-limited via `throttle:ai-generate:<companyId>` (TDD §12, resolves review finding #7) —
   * a flat, plan-independent abuse safety net regardless of tier. TDD §12 fixes the key
   * pattern/window (24h) but not a specific numeric limit — 10/24h is this implementation's
   * documented default, flagged in the final report as a product-owner-confirmable choice,
   * following the exact precedent `DevicesController.generateEnrollmentCode`'s doc comment
   * already sets for `throttle:enroll`.
   * Additionally quota-gated via `assertWithinPlanQuota` (BILLING_FDD §14, product decision
   * C6, resolved once real usage data existed) — a plan-tiered monthly cap resolved through
   * `FeatureFlagService.getAiGenerationMonthlyLimit`, never inlined here as an ad hoc check.
   * This is additive to the flat abuse limiter above, not a replacement: one is "don't hammer
   * the endpoint" (429), the other is "your plan's monthly allotment is used up" (402).
   */
  @Post('ai-generate')
  @UseGuards(FeatureFlagGuard)
  @Roles('OWNER', 'MANAGER')
  @RequiresFeature('AI_SCHEDULING')
  async generate(
    @Param('id') restaurantId: string,
    @Body() body: GenerateAiScheduleRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AiScheduleJobResponseDto> {
    await this.rateLimiter.assertWithinLimit('ai-generate', user.companyId!, 10, 24 * 60 * 60);
    const monthlyLimit = await this.assertWithinPlanQuota(user.companyId!);

    const restaurant = await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const jobId = await this.schedulesAiService.enqueueGenerate(restaurant.companyId, restaurantId, user.userId, body);
    if (monthlyLimit !== null) {
      await this.rateLimiter.recordOccurrence(
        'ai-generate-quota',
        user.companyId!,
        SchedulesAiController.AI_QUOTA_WINDOW_SECONDS,
      );
    }
    return plainToInstance(AiScheduleJobResponseDto, { jobId }, { excludeExtraneousValues: true });
  }

  /**
   * POST /restaurants/:id/schedules/ai-generate/:jobId/publish — TDD §5/§11.
   * "A manager reviews/edits the generated batch before it's treated as published — generation
   * never auto-publishes." Not feature-flag gated: a batch that already exists (generated while
   * the flag was on) may still need to be published even if the flag is later turned off, per
   * TDD §5's endpoint table, which only marks `ai-generate` itself with `@RequiresFeature`.
   */
  @Post('ai-generate/:jobId/publish')
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'shift.published', entityType: 'Shift', entityIdFrom: 'param', entityIdParam: 'jobId' })
  async publish(
    @Param('id') restaurantId: string,
    @Param('jobId') jobId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PublishAiScheduleResponseDto> {
    const restaurant = await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const result = await this.schedulesAiService.publishBatch(restaurant.companyId, restaurantId, jobId);
    return plainToInstance(PublishAiScheduleResponseDto, result, { excludeExtraneousValues: true });
  }
}

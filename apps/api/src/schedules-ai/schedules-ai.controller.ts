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
 * `AiScheduleProcessor.runGenerate`), so there is nothing yet to audit at this point; the
 * processor itself calls `AuditLogService.record(...)` directly once the batch is actually
 * written, mirroring `AbandonedShiftProcessor`'s system-initiated-write pattern. Publish DOES go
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
  ) {}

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
   * a flat, plan-independent safety net regardless of tier; plan-differentiated quotas are
   * explicitly deferred to `billing` (BILLING_FDD §14, product-owner confirmed this phase's
   * scope). TDD §12 fixes the key pattern/window (24h) but not a specific numeric limit — 10/24h
   * is this implementation's documented default, flagged in the final report as a
   * product-owner-confirmable choice, following the exact precedent
   * `DevicesController.generateEnrollmentCode`'s doc comment already sets for `throttle:enroll`.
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

    const restaurant = await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const jobId = await this.schedulesAiService.enqueueGenerate(restaurant.companyId, restaurantId, user.userId, body);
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

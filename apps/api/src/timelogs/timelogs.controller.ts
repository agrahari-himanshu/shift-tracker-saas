import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Request } from 'express';
import { AuditLogEntryResponseDto, ClockPunchRequestDto, CorrectTimeLogRequestDto, TimeLogResponseDto } from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { DeviceAuthGuard } from '../devices/guards/device-auth.guard';
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { TimeLogsService } from './timelogs.service';

interface DeviceAuthenticatedRequest extends Request {
  device: { id: string; restaurantId: string; companyId: string };
}

/**
 * TimeLogsController — TDD §5's API surface table + §8/§9.
 *
 * Kiosk punch routes (`/staff/:staffId/clock-in|clock-out|break-start|break-end`) are guarded
 * by `DeviceAuthGuard` only (no `JwtAuthGuard`/`TenantGuard` — there is no admin session on a
 * kiosk). Admin-facing routes (`correct`, `history`, the restaurant-scoped list) are guarded by
 * the usual `JwtAuthGuard`/`TenantGuard`/`RolesGuard` trio, matching every other controller in
 * this codebase.
 *
 * `AuditLogInterceptor` is wired at the class level (TDD §13.3, structural not opt-in) even
 * though the punch routes carry no `@Audit(...)` metadata of their own for clock-in — see each
 * handler's own comment for which of the four TimeLog-writing punches are audited.
 */
@ApiTags('timelogs')
@Controller()
@UseInterceptors(AuditLogInterceptor)
export class TimeLogsController {
  constructor(
    private readonly timeLogsService: TimeLogsService,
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
   * POST /staff/:staffId/clock-in — TDD §5. Rate-limited per §12.3's
   * `throttle:pin:<restaurantId>:<staffId>` key (60s rolling window) — a kiosk punch endpoint
   * re-verifies a 4-digit PIN on every call, exactly the kind of brute-forcible, high-frequency
   * endpoint §12 calls out for this treatment.
   */
  @Post('staff/:staffId/clock-in')
  @UseGuards(DeviceAuthGuard)
  @Audit({ action: 'timelog.clock_in', entityType: 'TimeLog' })
  async clockIn(@Param('staffId') staffId: string, @Body() body: ClockPunchRequestDto, @Req() req: DeviceAuthenticatedRequest): Promise<TimeLogResponseDto> {
    await this.rateLimiter.assertWithinLimit('pin', `${req.device.restaurantId}:${staffId}`, 5, 60);
    const timeLog = await this.timeLogsService.clockIn(staffId, req.device.restaurantId, req.device.companyId, req.device.id, body.pin);
    return plainToInstance(TimeLogResponseDto, timeLog, { excludeExtraneousValues: true });
  }

  /**
   * POST /staff/:staffId/clock-out — TDD §8.1's computation runs inside the service.
   *
   * NOTE: no `captureBeforeModel` here (unlike `correct`, below) — that mechanism resolves the
   * entity id to snapshot BEFORE the handler runs (see `AuditLogInterceptor.captureBefore`),
   * and this route's URL only carries `staffId`, not the `TimeLog`'s own id — it isn't known
   * until the service looks up the open TimeLog. The pre-clock-out row (`clockOutAt: null`) is
   * of little correction value anyway (an open shift has no `paidMinutes`/`breakMinutes` yet to
   * recover); the one endpoint that genuinely needs the pre-write snapshot for recovery is the
   * correction endpoint, which does carry the TimeLog id in its own URL.
   */
  @Post('staff/:staffId/clock-out')
  @UseGuards(DeviceAuthGuard)
  @Audit({ action: 'timelog.clock_out', entityType: 'TimeLog' })
  async clockOut(@Param('staffId') staffId: string, @Body() body: ClockPunchRequestDto, @Req() req: DeviceAuthenticatedRequest): Promise<TimeLogResponseDto> {
    await this.rateLimiter.assertWithinLimit('pin', `${req.device.restaurantId}:${staffId}`, 5, 60);
    const timeLog = await this.timeLogsService.clockOut(staffId, req.device.restaurantId, req.device.companyId, body.pin);
    return plainToInstance(TimeLogResponseDto, timeLog, { excludeExtraneousValues: true });
  }

  /** POST /staff/:staffId/break-start — TDD §5/§8. See `clockOut`'s note on `captureBeforeModel`. */
  @Post('staff/:staffId/break-start')
  @UseGuards(DeviceAuthGuard)
  @Audit({ action: 'timelog.break_start', entityType: 'TimeLog' })
  async breakStart(@Param('staffId') staffId: string, @Body() body: ClockPunchRequestDto, @Req() req: DeviceAuthenticatedRequest): Promise<TimeLogResponseDto> {
    await this.rateLimiter.assertWithinLimit('pin', `${req.device.restaurantId}:${staffId}`, 5, 60);
    const timeLog = await this.timeLogsService.breakStart(staffId, req.device.restaurantId, body.pin);
    return plainToInstance(TimeLogResponseDto, timeLog, { excludeExtraneousValues: true });
  }

  /** POST /staff/:staffId/break-end — TDD §5/§8. See `clockOut`'s note on `captureBeforeModel`. */
  @Post('staff/:staffId/break-end')
  @UseGuards(DeviceAuthGuard)
  @Audit({ action: 'timelog.break_end', entityType: 'TimeLog' })
  async breakEnd(@Param('staffId') staffId: string, @Body() body: ClockPunchRequestDto, @Req() req: DeviceAuthenticatedRequest): Promise<TimeLogResponseDto> {
    await this.rateLimiter.assertWithinLimit('pin', `${req.device.restaurantId}:${staffId}`, 5, 60);
    const timeLog = await this.timeLogsService.breakEnd(staffId, req.device.restaurantId, body.pin);
    return plainToInstance(TimeLogResponseDto, timeLog, { excludeExtraneousValues: true });
  }

  /**
   * PATCH /timelogs/:id/correct — TDD §8.3. `OWNER`, or `MANAGER` for their own restaurant.
   * `captureBeforeModel: 'timeLog'` on `@Audit` is what makes the pre-correction row
   * recoverable via `GET /timelogs/:id/history` — see `AuditLogInterceptor`.
   */
  @Patch('timelogs/:id/correct')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'timelog.corrected', entityType: 'TimeLog', captureBeforeModel: 'timeLog' })
  async correct(@Param('id') id: string, @Body() body: CorrectTimeLogRequestDto, @CurrentUser() user: AuthenticatedUser): Promise<TimeLogResponseDto> {
    const existing = await this.timeLogsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, existing.restaurantId);

    const corrected = await this.timeLogsService.correct(id, body);
    return plainToInstance(TimeLogResponseDto, corrected, { excludeExtraneousValues: true });
  }

  /**
   * GET /timelogs/:id/history — TDD §8.3. Same role/access rule as reading the TimeLog itself
   * (any role that can already read it — `OWNER`, or `MANAGER` for their own restaurant).
   */
  @Get('timelogs/:id/history')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
  @Roles('OWNER', 'MANAGER')
  async history(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<AuditLogEntryResponseDto[]> {
    const existing = await this.timeLogsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, existing.restaurantId);

    const rows = await this.timeLogsService.getHistory(id);
    return rows.map((row) => plainToInstance(AuditLogEntryResponseDto, row, { excludeExtraneousValues: true }));
  }

  /**
   * GET /restaurants/:restaurantId/timelogs — not in TDD §5's explicit table (which lists only
   * the non-self-evident endpoints), but needed for `web-admin`'s time-log review screen; same
   * tenant-scoping/RBAC convention as `StaffController`'s equivalent nested list route.
   */
  @Get('restaurants/:restaurantId/timelogs')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
  @Roles('OWNER', 'MANAGER')
  async listForRestaurant(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('staffId') staffId?: string,
  ): Promise<TimeLogResponseDto[]> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const timeLogs = await this.timeLogsService.listByRestaurant(restaurantId, staffId);
    return timeLogs.map((t) => plainToInstance(TimeLogResponseDto, t, { excludeExtraneousValues: true }));
  }
}

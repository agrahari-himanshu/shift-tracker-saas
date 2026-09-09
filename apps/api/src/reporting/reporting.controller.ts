import { Controller, Get, NotFoundException, Param, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { Readable } from 'stream';
import { DashboardSummaryResponseDto, PayrollReportResponseDto, ReportDateRangeQueryDto } from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { ReportingService } from './reporting.service';

/**
 * ReportingController — TDD §18.2's API surface. Read-only: no `@Audit(...)`/
 * `AuditLogInterceptor` here, since none of these routes write to a tenant-owned model
 * (TDD §13.3's audited-model list is a mutation list; a report is a view).
 */
@ApiTags('reporting')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class ReportingController {
  constructor(
    private readonly reportingService: ReportingService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /** Cross-tenant/cross-restaurant access to an existing restaurant 404s, never 403s (TDD §4.3). */
  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) {
        throw new NotFoundException();
      }
    }
  }

  private assertOwnCompany(user: AuthenticatedUser, routeCompanyId: string) {
    if (user.companyId !== routeCompanyId) {
      throw new NotFoundException();
    }
  }

  /**
   * GET /restaurants/:id/reports/payroll — TDD §18.2, JSON rendering.
   * Rate-limited via `throttle:report-export:<restaurantId>` (TDD §12) — a caller-controlled
   * date range up to 1 year, cursor-paginated with a `groupBy` per page of staff, is a real,
   * repeatable DB-cost endpoint (same category as `throttle:ai-generate`/`throttle:enroll`),
   * so it gets the same treatment rather than an inline, ad hoc check. This endpoint and its
   * `/export.csv` sibling share one bucket per restaurant, since they run the identical
   * underlying query shape and cost.
   */
  @Get('restaurants/:id/reports/payroll')
  @Roles('OWNER', 'MANAGER')
  async getPayrollReport(
    @Param('id') id: string,
    @Query() query: ReportDateRangeQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollReportResponseDto> {
    await this.restaurantsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, id);
    await this.rateLimiter.assertWithinLimit('report-export', id, 20, 60);

    const { start, end } = this.reportingService.parseAndValidateRange(query.startDate, query.endDate);
    const rows = await this.reportingService.getPayrollReport(id, start, end);

    return plainToInstance(
      PayrollReportResponseDto,
      { restaurantId: id, startDate: start.toISOString(), endDate: end.toISOString(), rows },
      { excludeExtraneousValues: true },
    );
  }

  /**
   * GET /restaurants/:id/reports/payroll/export.csv — TDD §18.2/§18.3. Streams the identical
   * row set `getPayrollReport` returns as JSON (same `ReportingService.streamPayrollReportRows`
   * underneath `streamPayrollReportCsvLines`) — one query, two renderers, so JSON and CSV can
   * never disagree. Validation runs eagerly, before the `Readable`/`StreamableFile` is built, so
   * a bad range still gets a normal 400 response rather than an error mid-stream after headers
   * are already sent.
   *
   * Shares the same `throttle:report-export:<restaurantId>` bucket as the JSON endpoint above
   * (TDD §12) — both run the identical underlying query shape/cost, so they're rate-limited as
   * one budget per restaurant rather than two independent ones a caller could double up on.
   */
  @Get('restaurants/:id/reports/payroll/export.csv')
  @Roles('OWNER', 'MANAGER')
  async exportPayrollReportCsv(
    @Param('id') id: string,
    @Query() query: ReportDateRangeQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StreamableFile> {
    await this.restaurantsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, id);
    await this.rateLimiter.assertWithinLimit('report-export', id, 20, 60);

    const { start, end } = this.reportingService.parseAndValidateRange(query.startDate, query.endDate);
    const lines = this.reportingService.streamPayrollReportCsvLines(id, start, end);
    const stream = Readable.from(mapToBuffers(lines));

    return new StreamableFile(stream, {
      type: 'text/csv',
      disposition: `attachment; filename="payroll-report-${id}.csv"`,
    });
  }

  /**
   * GET /companies/:id/reports/dashboard — TDD §18.2. Scoping delegates entirely to
   * `AuthorizationService.getAccessibleRestaurantIds` (never an inline role comparison here) —
   * `OWNER` gets `null` (company-wide), `MANAGER` gets their own `RestaurantManager` restaurant
   * ids (possibly empty), matching `GET /companies/:id/audit-log`'s scoping rule (§5).
   */
  @Get('companies/:id/reports/dashboard')
  @Roles('OWNER', 'MANAGER')
  async getDashboardSummary(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DashboardSummaryResponseDto> {
    this.assertOwnCompany(user, id);

    const restaurantIds = await this.authorizationService.getAccessibleRestaurantIds(user, id);
    const summary = await this.reportingService.getDashboardSummary(id, restaurantIds);

    return plainToInstance(DashboardSummaryResponseDto, summary, { excludeExtraneousValues: true });
  }
}

/** Node's `Readable.from` accepts an async iterable directly; StreamableFile wants Buffer chunks. */
async function* mapToBuffers(lines: AsyncGenerator<string>): AsyncGenerator<Buffer> {
  for await (const line of lines) {
    yield Buffer.from(line, 'utf-8');
  }
}

import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

export interface PayrollReportRow {
  staffId: string;
  staffName: string;
  totalPaidMinutes: number;
  totalBreakMinutes: number;
  timeLogCount: number;
}

export interface DashboardSummary {
  companyId: string;
  openShiftCount: number;
  openTimeLogCount: number;
  pendingCorrectionCount: number;
  activeStaffCount: number;
}

/**
 * ReportingService — TDD §18. Read-only: every number here is `TimeLog.paidMinutes`/
 * `breakMinutes` as already computed once at clock-out (§8.1), aggregated — never
 * recalculated. Runs through the same tenant-scoped `PrismaService` as every other module, no
 * special-casing (unlike `platform-admin`'s `platformPrisma`, which this module never touches).
 */
@Injectable()
export class ReportingService {
  /** Bounds how many `Staff` rows are pulled into memory per page while streaming a report. */
  private static readonly PAGE_SIZE = 200;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * TDD §18.2 — both report endpoints cap the requested range at 1 year, rejected as a
   * `BadRequestException` (a query-cost guard per §18.2's own wording, not a product limit).
   * The cap is measured as "at most 1 calendar year past `start`" via `setUTCFullYear(+1)`,
   * not a fixed 365/366-day constant — this is correct for the vast majority of start dates,
   * but has one known day of slop when `start` falls on Feb 29: `Date.setUTCFullYear` rolls
   * Feb 29 + 1 year to Mar 1 of the (non-leap) following year rather than clamping to Feb 28,
   * so a range anchored on a leap-day `startDate` gets a max end one day later than "exactly
   * 1 calendar year" would strictly mean. This is an accepted, harmless slop for a query-cost
   * guard (not a product limit), not something verified/fixed here — call this out again if
   * this cap is ever tightened into something load-bearing.
   * Also rejects a malformed date or `endDate < startDate` up front — the
   * same "validate before doing any work" shape as `TimeLogsService.correct`'s own guard.
   */
  parseAndValidateRange(startDate: string, endDate: string): { start: Date; end: Date } {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('startDate/endDate must be valid ISO 8601 dates.');
    }
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('endDate must not be before startDate.');
    }

    const maxEnd = new Date(start);
    maxEnd.setUTCFullYear(maxEnd.getUTCFullYear() + 1);
    if (end.getTime() > maxEnd.getTime()) {
      throw new BadRequestException('Date range must not exceed 1 year.');
    }

    return { start, end };
  }

  /**
   * The single data source behind both `GET /restaurants/:id/reports/payroll` (JSON) and its
   * `/export.csv` sibling — "one query, two renderers" (TDD §18.2) so they can never disagree.
   * Cursor-paginates over `Staff` (TDD §18.3 — bounded memory, not a `findMany` with no limit),
   * and for each page runs one `groupBy` over `TimeLog` scoped to just that page's staffIds and
   * the requested `clockInAt` range, summing the already-computed `paidMinutes`/`breakMinutes`.
   * Every active `Staff` row gets a row even with zero matching `TimeLog`s (a `0` shows a real
   * "no work in this range," not an absence a caller could mistake for "not fetched yet" — the
   * same "one real value, never hidden" principle applied to a missing data point).
   */
  async *streamPayrollReportRows(restaurantId: string, start: Date, end: Date): AsyncGenerator<PayrollReportRow> {
    let cursor: string | undefined;

    while (true) {
      const staffPage = await this.prisma.staff.findMany({
        where: { restaurantId, isDeleted: false },
        orderBy: { id: 'asc' },
        take: ReportingService.PAGE_SIZE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });
      if (staffPage.length === 0) {
        return;
      }

      const staffIds = staffPage.map((s) => s.id);
      const aggregates = await this.prisma.timeLog.groupBy({
        by: ['staffId'],
        where: {
          restaurantId,
          staffId: { in: staffIds },
          isDeleted: false,
          clockInAt: { gte: start, lte: end },
        },
        _sum: { paidMinutes: true, breakMinutes: true },
        _count: { _all: true },
      });
      const aggregateByStaffId = new Map(aggregates.map((a) => [a.staffId, a]));

      for (const staff of staffPage) {
        const aggregate = aggregateByStaffId.get(staff.id);
        yield {
          staffId: staff.id,
          staffName: staff.name,
          totalPaidMinutes: aggregate?._sum.paidMinutes ?? 0,
          totalBreakMinutes: aggregate?._sum.breakMinutes ?? 0,
          timeLogCount: aggregate?._count._all ?? 0,
        };
      }

      if (staffPage.length < ReportingService.PAGE_SIZE) {
        return;
      }
      cursor = staffPage[staffPage.length - 1].id;
    }
  }

  /** JSON rendering — collects `streamPayrollReportRows` into an array. */
  async getPayrollReport(restaurantId: string, start: Date, end: Date): Promise<PayrollReportRow[]> {
    const rows: PayrollReportRow[] = [];
    for await (const row of this.streamPayrollReportRows(restaurantId, start, end)) {
      rows.push(row);
    }
    return rows;
  }

  /**
   * CSV rendering of the identical row set `getPayrollReport` returns as JSON (TDD §18.3) —
   * write-only escaping (quote a field containing a comma/quote/newline, double up embedded
   * quotes), not a full CSV parser dependency.
   */
  async *streamPayrollReportCsvLines(restaurantId: string, start: Date, end: Date): AsyncGenerator<string> {
    yield ReportingService.toCsvRow(['staffId', 'staffName', 'totalPaidMinutes', 'totalBreakMinutes', 'timeLogCount']);
    for await (const row of this.streamPayrollReportRows(restaurantId, start, end)) {
      yield ReportingService.toCsvRow([row.staffId, row.staffName, row.totalPaidMinutes, row.totalBreakMinutes, row.timeLogCount]);
    }
  }

  private static toCsvRow(fields: Array<string | number>): string {
    return fields.map(ReportingService.csvEscape).join(',') + '\r\n';
  }

  private static csvEscape(value: string | number): string {
    const str = String(value);
    if (/["\n,]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * TDD §18.2 — `GET /companies/:id/reports/dashboard`'s summary counters. `restaurantIds`
   * follows `AuthorizationService.getAccessibleRestaurantIds`'s contract: `null` means
   * "no restaurant filter" (OWNER/company-wide), an array (possibly empty) means "restrict to
   * exactly these restaurants" (MANAGER) — an empty array must still filter (fail closed to
   * zero rows), never be treated as "no filter."
   */
  async getDashboardSummary(companyId: string, restaurantIds: string[] | null): Promise<DashboardSummary> {
    const restaurantScope = restaurantIds !== null ? { restaurantId: { in: restaurantIds } } : {};
    const now = new Date();

    const [openShiftCount, openTimeLogCount, pendingCorrectionCount, activeStaffCount] = await Promise.all([
      this.prisma.shift.count({
        where: {
          companyId,
          isDeleted: false,
          publishedAt: { not: null },
          startTime: { lte: now },
          endTime: { gte: now },
          ...restaurantScope,
        },
      }),
      this.prisma.timeLog.count({
        where: { companyId, isDeleted: false, clockOutAt: null, ...restaurantScope },
      }),
      this.prisma.timeLog.count({
        where: { companyId, isDeleted: false, autoClosedAt: { not: null }, ...restaurantScope },
      }),
      this.prisma.staff.count({
        where: { companyId, isDeleted: false, ...restaurantScope },
      }),
    ]);

    return { companyId, openShiftCount, openTimeLogCount, pendingCorrectionCount, activeStaffCount };
  }
}

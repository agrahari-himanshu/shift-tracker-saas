/**
 * Reporting service (backend TDD §18.2, `ReportingController`). Only layer
 * allowed to import `@shift-tracker/api-client` for this domain (frontend
 * TDD §2) — `useReporting` calls through here, never `httpClient` directly.
 *
 * `startDate`/`endDate` here are always already-converted UTC ISO instants —
 * the local-day → UTC conversion happens in `ReportDateRangePicker` (frontend
 * TDD §11), not here; this service is a dumb pass-through of the query string.
 */
import type { DashboardSummaryResponseDto, PayrollReportResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export interface ReportDateRangeParams {
  startDate: string;
  endDate: string;
}

const rangeQueryString = ({ startDate, endDate }: ReportDateRangeParams) =>
  `startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;

export const reportingService = {
  getPayrollReport: (restaurantId: string, range: ReportDateRangeParams) =>
    httpClient.get<PayrollReportResponseDto>(`/restaurants/${restaurantId}/reports/payroll?${rangeQueryString(range)}`),

  /**
   * Returns the raw CSV as a `Blob` (backend TDD §18.2/§18.3, frontend TDD
   * §11's authenticated-blob-download pattern) — `useReporting.exportCsv`
   * turns this into an `URL.createObjectURL` + synthetic `<a download>`
   * click, since a plain `<a href>` can't carry the in-memory bearer JWT.
   */
  exportPayrollReportCsv: (restaurantId: string, range: ReportDateRangeParams) =>
    httpClient.downloadBlob(`/restaurants/${restaurantId}/reports/payroll/export.csv?${rangeQueryString(range)}`),

  getDashboardSummary: (companyId: string) =>
    httpClient.get<DashboardSummaryResponseDto>(`/companies/${companyId}/reports/dashboard`),
};

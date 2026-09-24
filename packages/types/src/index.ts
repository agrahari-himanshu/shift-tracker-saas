/**
 * Shift Tracker SaaS — Shared Types
 *
 * This barrel exports all DTOs, response shapes, and shared interfaces used across
 * `apps/api` and the generated `packages/api-client` (TDD §13).
 */

// Common
export * from './common/base.dto';

// Observability
export * from './observability/client-error-report.dto';

// Auth
export * from './auth/signup-request.dto';
export * from './auth/login-request.dto';
export * from './auth/verify-email-request.dto';
export * from './auth/forgot-password-request.dto';
export * from './auth/reset-password-request.dto';
export * from './auth/resend-verification-request.dto';
export * from './auth/auth-tokens-response.dto';
export * from './auth/user-response.dto';
export * from './auth/enroll-mfa-response.dto';
export * from './auth/verify-mfa-request.dto';
export * from './auth/verify-mfa-response.dto';
export * from './auth/disable-mfa-request.dto';
export * from './auth/mfa-challenge-request.dto';
export * from './auth/mfa-status-response.dto';

// Companies
export * from './companies/company-response.dto';
export * from './companies/update-company-request.dto';
export * from './companies/invite-request.dto';
export * from './companies/invite-response.dto';
export * from './companies/invite-accept-request.dto';
export * from './companies/membership-response.dto';
export * from './companies/audit-log-response.dto';
export * from './companies/paginated-members-response.dto';

// Platform admin
export * from './platform-admin/platform-company-response.dto';
export * from './platform-admin/list-companies-query.dto';
export * from './platform-admin/list-platform-audit-log-query.dto';
export * from './platform-admin/update-payment-provider.dto';
export * from './platform-admin/set-enterprise-subscription.dto';

// Restaurants
export * from './restaurants/restaurant-response.dto';
export * from './restaurants/create-restaurant-request.dto';
export * from './restaurants/update-restaurant-request.dto';

// Staff
export * from './staff/staff-response.dto';
export * from './staff/create-staff-request.dto';
export * from './staff/update-staff-request.dto';
export * from './staff/identify-staff-request.dto';
export * from './staff/staff-identify-response.dto';
export * from './staff/staff-current-status-response.dto';

// Feature flags
export * from './feature-flags/feature-flags.types';
export * from './feature-flags/feature-flag-response.dto';
export * from './feature-flags/set-feature-flag-request.dto';

// Devices
export * from './devices/generate-enrollment-code-request.dto';
export * from './devices/redeem-enrollment-code-request.dto';
export * from './devices/enrollment-code-response.dto';
export * from './devices/device-redeem-response.dto';
export * from './devices/device-response.dto';

// Shifts
export * from './shifts/shift-response.dto';
export * from './shifts/create-shift-request.dto';
export * from './shifts/update-shift-request.dto';

// TimeLogs
export * from './timelogs/timelog-response.dto';
export * from './timelogs/break-response.dto';
export * from './timelogs/clock-punch-request.dto';
export * from './timelogs/correct-timelog-request.dto';

// Payroll policies
export * from './payroll-policies/upsert-payroll-policy-request.dto';
export * from './payroll-policies/payroll-policy-response.dto';

// Payroll periods (TDD §8.3, 2026-09-24 — payroll period locking, now in scope)
export * from './payroll-periods/create-payroll-period-request.dto';
export * from './payroll-periods/payroll-period-response.dto';

// Schedules AI
export * from './schedules-ai/generate-ai-schedule-request.dto';
export * from './schedules-ai/ai-schedule-job-response.dto';
export * from './schedules-ai/publish-ai-schedule-response.dto';

// Reporting
export * from './reporting/report-date-range-query.dto';
export * from './reporting/payroll-report-response.dto';
export * from './reporting/dashboard-summary-response.dto';

// Observability
export * from './observability/client-error-report.dto';

// Billing
export * from './billing/start-checkout-request.dto';
export * from './billing/cancel-subscription-request.dto';
export * from './billing/cancel-subscription-response.dto';
export * from './billing/subscription-response.dto';
export * from './billing/invoice-response.dto';
export * from './billing/checkout-response.dto';

// Data Lifecycle (GDPR/CCPA — export, right-to-erasure)
export * from './data-lifecycle/staff-data-export-response.dto';
export * from './data-lifecycle/user-data-export-response.dto';
export * from './data-lifecycle/erase-subject-request.dto';

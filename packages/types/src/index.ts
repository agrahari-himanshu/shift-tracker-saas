/**
 * Shift Tracker SaaS — Shared Types
 *
 * This barrel exports all DTOs, response shapes, and shared interfaces used across
 * `apps/api` and the generated `packages/api-client` (TDD §13).
 */

// Common
export * from './common/base.dto';

// Auth
export * from './auth/signup-request.dto';
export * from './auth/login-request.dto';
export * from './auth/verify-email-request.dto';
export * from './auth/forgot-password-request.dto';
export * from './auth/reset-password-request.dto';
export * from './auth/resend-verification-request.dto';
export * from './auth/auth-tokens-response.dto';
export * from './auth/user-response.dto';

// Companies
export * from './companies/company-response.dto';
export * from './companies/update-company-request.dto';
export * from './companies/invite-request.dto';
export * from './companies/invite-accept-request.dto';
export * from './companies/membership-response.dto';
export * from './companies/audit-log-response.dto';
export * from './companies/paginated-members-response.dto';

// Platform admin
export * from './platform-admin/platform-company-response.dto';
export * from './platform-admin/list-companies-query.dto';

// Restaurants
export * from './restaurants/restaurant-response.dto';
export * from './restaurants/create-restaurant-request.dto';
export * from './restaurants/update-restaurant-request.dto';

// Staff
export * from './staff/staff-response.dto';
export * from './staff/create-staff-request.dto';
export * from './staff/update-staff-request.dto';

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

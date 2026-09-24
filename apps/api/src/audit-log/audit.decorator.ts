import { SetMetadata } from '@nestjs/common';

export const AUDIT_METADATA_KEY = 'audit:metadata';

export interface AuditMetadata {
  action: string;
  entityType:
    | 'Company'
    | 'Restaurant'
    | 'Staff'
    | 'Shift'
    | 'CompanyFeatureFlag'
    | 'Device'
    | 'PayrollAdjustmentPolicy'
    | 'TimeLog'
    | 'CompanyMembership'
    | 'RestaurantManager'
    | 'Invite'
    | 'Subscription'
    | 'PayrollPeriod'
    // TDD §6.8 (implements FDD §7.1) — MFA enroll/verify/disable/recovery-code-consumption.
    // In practice these four writes are made via direct `AuditLogService.record(...)` calls
    // from `MfaService` (see its class doc comment) rather than this `@Audit(...)` decorator —
    // none of the four MFA endpoints' responses expose `UserMfa.id` for the decorator's
    // `response.id` convention, and `/mfa/challenge` runs pre-session (no `req.user`). Added
    // here anyway so `entityType: 'UserMfa'` is a recognized, typo-checked value wherever a
    // future MFA-adjacent controller method might use the decorator directly.
    | 'UserMfa';
  /** Fetch the id of the affected entity from the response body ('response.id' default) or a param. */
  entityIdFrom?: 'response' | 'param';
  entityIdParam?: string;
  /**
   * TDD §13.3 — "For `TimeLog` specifically, the interceptor captures the full pre-write row
   * (not just the diffed fields) into `metadata.before`, since a correction (§8.3) needs the
   * original punch times recoverable, not just 'something changed.'" Set to the Prisma client
   * delegate name (e.g. `'timeLog'`) of the model to snapshot; `AuditLogInterceptor` reads the
   * row by the resolved entity id BEFORE invoking the handler, and includes it verbatim as
   * `metadata.before` alongside the post-write response as `metadata.after`. Left unset for
   * every other audited model — none of them have a documented "recover the original values"
   * requirement, so capturing a full row for all of them would be scope creep, not a fix.
   */
  captureBeforeModel?: 'timeLog';
}

/**
 * TDD §13.3 — marks a controller method as a write that must produce an `AuditLog` row.
 * `AuditLogInterceptor` reads this metadata; it is wired on the controller (structural,
 * not opt-in) so a new mutating endpoint on an audited model can't skip it silently.
 */
export const Audit = (metadata: AuditMetadata) => SetMetadata(AUDIT_METADATA_KEY, metadata);

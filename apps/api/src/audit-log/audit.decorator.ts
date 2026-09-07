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
    | 'Invite';
  /** Fetch the id of the affected entity from the response body ('response.id' default) or a param. */
  entityIdFrom?: 'response' | 'param';
  entityIdParam?: string;
}

/**
 * TDD §13.3 — marks a controller method as a write that must produce an `AuditLog` row.
 * `AuditLogInterceptor` reads this metadata; it is wired on the controller (structural,
 * not opt-in) so a new mutating endpoint on an audited model can't skip it silently.
 */
export const Audit = (metadata: AuditMetadata) => SetMetadata(AUDIT_METADATA_KEY, metadata);

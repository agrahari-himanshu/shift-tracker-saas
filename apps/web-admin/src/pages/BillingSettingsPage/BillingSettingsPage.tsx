import { AdminShellView } from '../../views/AdminShellView';
import { BillingSettingsView } from '../../views/BillingSettingsView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/billing`. OWNER-only (BILLING_FDD §10 — "visible only to the Company Owner
 * role, not Restaurant Manager"), enforced the same way as every other Owner-gated
 * screen (`useRequireRole`), and again server-side by `BillingController`'s
 * `@Roles('OWNER')`. No `:companyId` route param: `TenantGuard` resolves the caller's
 * company from the JWT for every `/billing/*` route, so — unlike
 * `/companies/:companyId/payroll-policy` — there's no scope to carry in the URL.
 */
export function BillingSettingsPage() {
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed) return null;

  return (
    <AdminShellView>
      <BillingSettingsView />
    </AdminShellView>
  );
}

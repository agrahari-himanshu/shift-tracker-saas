import { useEffect, useState } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import { billingService } from '../../services/billingService';

/**
 * Composed hook (frontend TDD §4.2), Billing Phase B4 — a deliberately narrow sibling of
 * `useBillingSettings` for `AdminShellView`'s read-only dunning banner (BILLING_FDD §9's "shown
 * on key admin pages during PAST_DUE", not just the Billing settings screen). Calling
 * `useBillingSettings` from the shell was considered and rejected: that hook also fetches the
 * paginated invoice list on mount, which would refire on every route change the shell wraps —
 * this hook fetches only `GET /billing/subscription` and reads its `dunningStatus`, accepting
 * one duplicate subscription fetch against `BillingSettingsPage` (which already pays for its
 * own richer `useBillingSettings` call) rather than an invoice-list fetch on every page.
 *
 * `GET /billing/subscription` is `@Roles('OWNER')`-gated (`billing.controller.ts`) — `enabled`
 * lets the caller withhold the fetch until it knows the current user is an OWNER (and
 * authenticated), the same guard shape `AdminShellView` already applies before rendering
 * `VerificationBanner`. A 404 ("no subscription yet" — BILLING_FDD §4) is a real, expected
 * outcome, not an error: normalized to `'NONE'` so the banner simply doesn't render, matching
 * `SubscriptionResponseDto.dunningStatus`'s own `ACTIVE`-reads-as-`NONE` normalization.
 */
export function useDunningStatus(enabled: boolean) {
  const [dunningStatus, setDunningStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setDunningStatus(null);
      return;
    }

    let cancelled = false;

    billingService
      .getSubscription()
      .then((result) => {
        if (!cancelled) setDunningStatus(result.dunningStatus);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setDunningStatus('NONE');
        } else {
          throw err;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { dunningStatus };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import type { InvoiceResponseDto, SubscriptionResponseDto } from '@shift-tracker/types';
import { billingService } from '../../services/billingService';

const INVOICE_PAGE_SIZE = 20;

/**
 * Composed hook (frontend TDD §4.2) — the OWNER-only Billing settings screen's single
 * data source. No raw `constate` context: like `usePayrollPolicy`, this is a low-churn,
 * single-record-per-company resource, and there's no `billing.*` WS event in the
 * domain/WS-event table to subscribe to (BILLING_FDD §8's webhook-driven writes land via
 * `ProcessBillingEventJob`, not a client-facing socket event) — mutations here
 * (`startCheckout`/`cancelSubscription`) reconcile by refetching `GET /billing/subscription`,
 * matching `usePayrollPolicy.save`'s refetch-after-write shape.
 *
 * `GET /billing/subscription`'s 404 ("no subscription exists yet" — BILLING_FDD §4) and
 * `POST /billing/checkout`/`POST /billing/cancel`'s 409 ("no real provider subscription to
 * act on yet, use checkout instead") are both expected, named outcomes — surfaced as state
 * for `BillingSettingsView` to render inline messaging, never swallowed silently.
 */
export function useBillingSettings() {
  const [subscription, setSubscription] = useState<SubscriptionResponseDto | null>(null);
  const [hasNoSubscription, setHasNoSubscription] = useState(false);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);

  const [invoices, setInvoices] = useState<InvoiceResponseDto[]>([]);
  const [invoiceTotal, setInvoiceTotal] = useState(0);
  const [invoicePage, setInvoicePage] = useState(0);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(false);

  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [isCanceling, setIsCanceling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const refetchSubscription = useCallback(async () => {
    setIsLoadingSubscription(true);
    try {
      const result = await billingService.getSubscription();
      setSubscription(result);
      setHasNoSubscription(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSubscription(null);
        setHasNoSubscription(true);
      } else {
        throw err;
      }
    } finally {
      setIsLoadingSubscription(false);
    }
  }, []);

  useEffect(() => {
    refetchSubscription();
  }, [refetchSubscription]);

  const refetchInvoices = useCallback(async () => {
    setIsLoadingInvoices(true);
    try {
      const result = await billingService.listInvoices(invoicePage + 1, INVOICE_PAGE_SIZE);
      setInvoices(result.items);
      setInvoiceTotal(result.total);
    } finally {
      setIsLoadingInvoices(false);
    }
  }, [invoicePage]);

  useEffect(() => {
    refetchInvoices();
  }, [refetchInvoices]);

  const invoicePageCount = useMemo(() => Math.max(1, Math.ceil(invoiceTotal / INVOICE_PAGE_SIZE)), [invoiceTotal]);

  /**
   * `POST /billing/checkout` returns a hosted-checkout redirect URL (BILLING_FDD §10) — this
   * is a real page navigation, not a SPA transition, so the caller's `checkoutUrl` state never
   * lingers for a component to render as a link; success ends in `window.location.href`.
   */
  const startCheckout = useCallback(async (planKey: 'FREE' | 'PRO' | 'ENTERPRISE') => {
    setIsStartingCheckout(true);
    setCheckoutError(null);
    try {
      const { checkoutUrl } = await billingService.startCheckout({ planKey });
      window.location.href = checkoutUrl;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setCheckoutError(err.message);
      } else {
        throw err;
      }
    } finally {
      setIsStartingCheckout(false);
    }
  }, []);

  const cancelSubscription = useCallback(
    async (atPeriodEnd: boolean) => {
      setIsCanceling(true);
      setCancelError(null);
      try {
        await billingService.cancelSubscription({ atPeriodEnd });
        await refetchSubscription();
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setCancelError(err.message);
        } else {
          throw err;
        }
      } finally {
        setIsCanceling(false);
      }
    },
    [refetchSubscription],
  );

  const clearCheckoutError = useCallback(() => setCheckoutError(null), []);
  const clearCancelError = useCallback(() => setCancelError(null), []);

  return {
    subscription,
    hasNoSubscription,
    isLoadingSubscription,
    invoices,
    invoicePage,
    setInvoicePage,
    invoicePageCount,
    isLoadingInvoices,
    startCheckout,
    isStartingCheckout,
    checkoutError,
    clearCheckoutError,
    cancelSubscription,
    isCanceling,
    cancelError,
    clearCancelError,
    refetchSubscription,
  };
}

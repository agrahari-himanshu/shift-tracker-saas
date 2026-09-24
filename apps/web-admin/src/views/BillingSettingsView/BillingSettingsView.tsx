import { useCallback, useState } from 'react';
import { Typography } from '@mui/material';
import { ConfirmDialog, Loader, useDisclosure, useTableFilters, useToast } from '@shift-tracker/ui';
import { INVOICE_HISTORY_SEARCH_FILTERS, InvoiceHistoryTable } from '../../components/InvoiceHistoryTable';
import { PlanActionsPanel, type PlanKey } from '../../components/PlanActionsPanel';
import { PlanSummaryCard } from '../../components/PlanSummaryCard';
import { UsageLimitList, type UsageLimitItem } from '../../components/UsageLimitList';
import { useBillingSettings } from '../../hooks/useBillingSettings';
import { EmptyStateText, Root } from './BillingSettingsView.styles';

/**
 * OWNER-only Billing settings screen (BILLING_FDD §9/§10). Composes the single
 * `useBillingSettings` hook with the four pure display/action components. Owns only local
 * UI state — the selected target plan for the change-plan Dropdown and the cancel-confirm
 * dialog's open state (via `useDisclosure`) — never domain state (frontend TDD §5).
 *
 * `atPeriodEnd: true` is hardcoded for the confirm action: BILLING_FDD §7 calls this "the
 * normal path" (keep access through the already-paid period); an immediate-cancel option
 * isn't part of this screen's exposed surface (unexercised by any FDD/TDD requirement for
 * this phase, not an oversight).
 */
export function BillingSettingsView() {
  const {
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
    cancelSubscription,
    isCanceling,
    cancelError,
  } = useBillingSettings();
  const [selectedPlanKey, setSelectedPlanKey] = useState<PlanKey>('PRO');
  const cancelDialog = useDisclosure();
  const toast = useToast();
  const {
    filterValues: invoiceFilterValues,
    setFilterValue: setInvoiceFilterValue,
    resetFilters: resetInvoiceFilters,
    filteredRows: filteredInvoices,
    activeFilterCount: activeInvoiceFilterCount,
  } = useTableFilters(invoices, INVOICE_HISTORY_SEARCH_FILTERS);

  const handleChangePlan = useCallback(() => {
    startCheckout(selectedPlanKey);
  }, [startCheckout, selectedPlanKey]);

  const handleConfirmCancel = useCallback(async () => {
    await cancelSubscription(true);
    cancelDialog.close();
    toast.show('Subscription set to cancel at period end.', 'success');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancelSubscription]);

  if (isLoadingSubscription) {
    return (
      <Root>
        <Loader label="Loading billing details…" />
      </Root>
    );
  }

  if (hasNoSubscription || !subscription) {
    return (
      <Root>
        <EmptyStateText variant="body1">
          No subscription found for this company yet. Choose a plan below to start one.
        </EmptyStateText>
        <PlanActionsPanel
          selectedPlanKey={selectedPlanKey}
          onSelectedPlanKeyChange={setSelectedPlanKey}
          onChangePlan={handleChangePlan}
          isChangingPlan={isStartingCheckout}
          checkoutError={checkoutError}
          onRequestCancel={cancelDialog.open}
          isCancelDisabled
          cancelError={cancelError}
          hideCancelSection
        />
      </Root>
    );
  }

  const usageItems: UsageLimitItem[] = [
    { key: 'restaurants', label: 'Restaurants', used: subscription.usage.restaurants.used, limit: subscription.usage.restaurants.limit },
    { key: 'staff', label: 'Staff', used: subscription.usage.staff.used, limit: subscription.usage.staff.limit },
  ];

  return (
    <Root>
      <Typography variant="h6">Billing</Typography>

      <PlanSummaryCard
        planName={subscription.planName}
        status={subscription.status}
        currentPeriodStart={subscription.currentPeriodStart}
        currentPeriodEnd={subscription.currentPeriodEnd}
        trialEndsAt={subscription.trialEndsAt}
        cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
      />

      <UsageLimitList items={usageItems} />

      <PlanActionsPanel
        selectedPlanKey={selectedPlanKey}
        onSelectedPlanKeyChange={setSelectedPlanKey}
        onChangePlan={handleChangePlan}
        isChangingPlan={isStartingCheckout}
        checkoutError={checkoutError}
        onRequestCancel={cancelDialog.open}
        isCancelDisabled={subscription.cancelAtPeriodEnd || subscription.status === 'CANCELED'}
        cancelError={cancelError}
      />

      <Typography variant="h6">Invoices</Typography>
      <InvoiceHistoryTable
        invoices={filteredInvoices}
        isLoading={isLoadingInvoices}
        page={invoicePage}
        pageCount={invoicePageCount}
        onPageChange={setInvoicePage}
        filterValues={invoiceFilterValues}
        onFilterChange={setInvoiceFilterValue}
        onFiltersReset={activeInvoiceFilterCount > 0 ? resetInvoiceFilters : undefined}
      />

      <ConfirmDialog
        open={cancelDialog.isOpen}
        title="Cancel subscription"
        description="Your company keeps access through the end of the current billing period, then the subscription ends. This can be undone by choosing a plan again before the period ends."
        confirmLabel="Cancel subscription"
        confirmColor="error"
        isConfirming={isCanceling}
        onConfirm={handleConfirmCancel}
        onCancel={cancelDialog.close}
      />
    </Root>
  );
}

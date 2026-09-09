import { useState } from 'react';
import { Typography } from '@mui/material';
import { Dropdown, Loader, ToggleButtonGroup, useToast } from '@shift-tracker/ui';
import { usePayrollPolicy } from '../../hooks/usePayrollPolicy';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';
import { PayrollPolicyForm } from '../../components/PayrollPolicyForm';
import type { PayrollPolicyFormValues } from '../../components/PayrollPolicyForm';
import { Root } from './PayrollPolicySettingsView.styles';

export interface PayrollPolicySettingsViewProps {
  companyId: string;
}

const SCOPE_OPTIONS = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'RESTAURANT', label: 'Restaurant' },
];

/**
 * Holds the scope toggle and (when Restaurant scope) the selected restaurant
 * as local UI state (frontend TDD §5) — neither is domain state. Calls
 * `usePayrollPolicy` and `useRestaurantManagement` (read-only use of the
 * latter here, resolving restaurant identity for the picker).
 */
export function PayrollPolicySettingsView({ companyId }: PayrollPolicySettingsViewProps) {
  const [scope, setScope] = useState<'COMPANY' | 'RESTAURANT'>('COMPANY');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { restaurantList } = useRestaurantManagement();
  const { policy, isLoading, save } = usePayrollPolicy(scope, companyId, selectedRestaurantId);
  const toast = useToast();

  const handleScopeChange = (value: string) => {
    setScope(value as 'COMPANY' | 'RESTAURANT');
    setSelectedRestaurantId(null);
  };

  const handleSubmit = async (values: PayrollPolicyFormValues) => {
    setIsSubmitting(true);
    try {
      await save(values);
    } catch {
      toast.show('Failed to save payroll policy', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canEdit = scope === 'COMPANY' || Boolean(selectedRestaurantId);

  return (
    <Root>
      <Typography variant="h6">Payroll policy</Typography>
      <ToggleButtonGroup value={scope} options={SCOPE_OPTIONS} onChange={handleScopeChange} />
      {scope === 'RESTAURANT' ? (
        <Dropdown
          label="Restaurant"
          value={selectedRestaurantId ?? ''}
          onChange={(value) => setSelectedRestaurantId(value as string)}
          options={restaurantList.map((restaurant) => ({ value: restaurant.id, label: restaurant.name }))}
        />
      ) : null}
      {isLoading ? <Loader label="Loading payroll policy…" /> : null}
      {!isLoading && canEdit ? (
        <PayrollPolicyForm
          key={`${scope}-${selectedRestaurantId ?? 'company'}`}
          initialValues={policy ?? undefined}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
        />
      ) : null}
    </Root>
  );
}

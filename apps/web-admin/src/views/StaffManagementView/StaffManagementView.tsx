import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { Dialog, DialogTitle, DialogContent } from '@mui/material';
import { Button, useDisclosure, useTableFilters } from '@shift-tracker/ui';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { STAFF_SEARCH_FILTERS, StaffTable } from '../../components/StaffTable';
import { StaffForm } from '../../components/StaffForm';
import type { StaffFormValues } from '../../components/StaffForm';
import { AbandonedShiftBanner } from '../../components/AbandonedShiftBanner';
import { Header, Root } from './StaffManagementView.styles';

export interface StaffManagementViewProps {
  restaurantId: string;
}

/**
 * Composes `useStaffManagement(restaurantId)` (the one composed hook per
 * frontend TDD §5) + `useDisclosure()` for the form dialog + local UI state
 * (`editingStaffId`) that picks create vs. edit — no `Staff` domain state lives
 * here, only local UI state.
 *
 * Also composes `useTimeTracking(restaurantId)` — a genuine two-domain span
 * (§5's documented exception) — purely to surface the abandoned-shift
 * persistent banner (backend TDD §8.4) and the weekly-cap-alert toast here.
 * This is an interim home: there is no dedicated `TimeLogsEditorView` yet
 * (separate, still-unbuilt Phase 5 frontend task), and this is the closest
 * existing restaurant-scoped, staff/time-adjacent View. Move this
 * composition to `TimeLogsEditorView` once it exists rather than leaving it
 * here by default.
 */
export function StaffManagementView({ restaurantId }: StaffManagementViewProps) {
  const { staffList, isLoading, createStaff, updateStaff, deleteStaff } = useStaffManagement(restaurantId);
  const { unresolvedAbandonedTimeLogs } = useTimeTracking(restaurantId);
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    staffList,
    STAFF_SEARCH_FILTERS,
  );
  const formDialog = useDisclosure();
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const editingStaff = useMemo(
    () => (editingStaffId ? staffList.find((staff) => staff.id === editingStaffId) : undefined),
    [editingStaffId, staffList],
  );

  const handleOpenCreate = useCallback(() => {
    setEditingStaffId(null);
    formDialog.open();
  }, [formDialog]);

  const handleOpenEdit = useCallback(
    (id: string) => {
      setEditingStaffId(id);
      formDialog.open();
    },
    [formDialog],
  );

  const handleSubmit = useCallback(
    async (values: StaffFormValues) => {
      setIsSubmitting(true);
      try {
        if (editingStaffId) {
          await updateStaff(editingStaffId, values);
        } else {
          await createStaff(values);
        }
        formDialog.close();
      } finally {
        setIsSubmitting(false);
      }
    },
    [createStaff, updateStaff, editingStaffId, formDialog],
  );

  const handleDelete = useCallback(
    (id: string) => {
      deleteStaff(id);
    },
    [deleteStaff],
  );

  return (
    <Root>
      <AbandonedShiftBanner count={unresolvedAbandonedTimeLogs.length} />

      <Header>
        <Typography variant="h6">Staff</Typography>
        <Button variant="contained" onClick={handleOpenCreate}>
          Add Staff
        </Button>
      </Header>

      <StaffTable
        staffList={filteredRows}
        isLoading={isLoading}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />

      <Dialog open={formDialog.isOpen} onClose={formDialog.close}>
        <DialogTitle>{editingStaffId ? 'Edit staff member' : 'Add staff member'}</DialogTitle>
        <DialogContent>
          <StaffForm
            initialValues={
              editingStaff
                ? { name: editingStaff.name, weeklyHourCap: editingStaff.weeklyHourCap ?? undefined }
                : undefined
            }
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
            onCancel={formDialog.close}
          />
        </DialogContent>
      </Dialog>
    </Root>
  );
}

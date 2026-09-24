import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Typography, Dialog, DialogTitle } from '@mui/material';
import { Button, useDisclosure, useTableFilters } from '@shift-tracker/ui';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';
import { RESTAURANT_SEARCH_FILTERS, RestaurantTable } from '../../components/RestaurantTable';
import { RestaurantForm } from '../../components/RestaurantForm';
import type { RestaurantFormValues } from '../../components/RestaurantForm';
import { Content, Header, Root } from './RestaurantManagementView.styles';

/**
 * Composes `useRestaurantManagement()` (the one composed hook per frontend TDD
 * §5) + `useDisclosure()` for the form dialog + local UI state
 * (`editingRestaurantId`) that picks create vs. edit — no `Restaurant` domain
 * state lives here, only local UI state.
 */
export function RestaurantManagementView() {
  const { restaurantList, isLoading, createRestaurant, updateRestaurant, deleteRestaurant } =
    useRestaurantManagement();
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    restaurantList,
    RESTAURANT_SEARCH_FILTERS,
  );
  const navigate = useNavigate();
  const formDialog = useDisclosure();
  const [editingRestaurantId, setEditingRestaurantId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const editingRestaurant = useMemo(
    () => (editingRestaurantId ? restaurantList.find((restaurant) => restaurant.id === editingRestaurantId) : undefined),
    [editingRestaurantId, restaurantList],
  );

  const handleOpenCreate = useCallback(() => {
    setEditingRestaurantId(null);
    formDialog.open();
  }, [formDialog]);

  const handleOpenEdit = useCallback(
    (id: string) => {
      setEditingRestaurantId(id);
      formDialog.open();
    },
    [formDialog],
  );

  const handleSubmit = useCallback(
    async (values: RestaurantFormValues) => {
      setIsSubmitting(true);
      try {
        if (editingRestaurantId) {
          await updateRestaurant(editingRestaurantId, values);
        } else {
          await createRestaurant(values);
        }
        formDialog.close();
      } finally {
        setIsSubmitting(false);
      }
    },
    [createRestaurant, updateRestaurant, editingRestaurantId, formDialog],
  );

  const handleDelete = useCallback(
    (id: string) => {
      deleteRestaurant(id);
    },
    [deleteRestaurant],
  );

  const handleSchedule = useCallback(
    (id: string) => {
      navigate(`/restaurants/${id}/schedule`);
    },
    [navigate],
  );

  const handleStaff = useCallback(
    (id: string) => {
      navigate(`/restaurants/${id}/staff`);
    },
    [navigate],
  );

  const handlePayrollReport = useCallback(
    (id: string) => {
      navigate(`/restaurants/${id}/reports/payroll`);
    },
    [navigate],
  );

  const handleDevices = useCallback(
    (id: string) => {
      navigate(`/restaurants/${id}/devices`);
    },
    [navigate],
  );

  const handleTimeLogs = useCallback(
    (id: string) => {
      navigate(`/restaurants/${id}/timelogs`);
    },
    [navigate],
  );

  return (
    <Root>
      <Header>
        <Typography variant="h6">Restaurants</Typography>
        <Button variant="contained" onClick={handleOpenCreate}>
          Add Restaurant
        </Button>
      </Header>

      <RestaurantTable
        restaurantList={filteredRows}
        isLoading={isLoading}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
        onSchedule={handleSchedule}
        onStaff={handleStaff}
        onPayrollReport={handlePayrollReport}
        onDevices={handleDevices}
        onTimeLogs={handleTimeLogs}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />

      <Dialog open={formDialog.isOpen} onClose={formDialog.close}>
        <DialogTitle>{editingRestaurantId ? 'Edit restaurant' : 'Add restaurant'}</DialogTitle>
        <Content>
          <RestaurantForm
            initialValues={
              editingRestaurant
                ? {
                    name: editingRestaurant.name,
                    address: editingRestaurant.address,
                    timezone: editingRestaurant.timezone,
                  }
                : undefined
            }
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
            onCancel={formDialog.close}
          />
        </Content>
      </Dialog>
    </Root>
  );
}

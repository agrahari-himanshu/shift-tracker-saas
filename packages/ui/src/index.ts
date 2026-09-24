// Theme
export { theme, marineColors } from './theme';

// Components
export { Box } from './components/Box';
export type { BoxProps } from './components/Box';

export { Button } from './components/Button';
export type { ButtonProps } from './components/Button';

export { IconButton } from './components/IconButton';
export type { IconButtonProps } from './components/IconButton';

export { AppShell } from './components/AppShell';
export type { AppShellProps } from './components/AppShell';

export { AppHeader, NavLinkItem } from './components/AppHeader';
export type { AppHeaderProps, AppHeaderNavItem } from './components/AppHeader';

export { TextField } from './components/TextField';
export type { TextFieldProps } from './components/TextField';

export { SearchField } from './components/SearchField';
export type { SearchFieldProps } from './components/SearchField';

export { DatePickerInput } from './components/DatePickerInput';
export type { DatePickerInputProps } from './components/DatePickerInput';

export { TimePicker } from './components/TimePicker';
export type { TimePickerProps } from './components/TimePicker';

export { Checkbox } from './components/Checkbox';
export type { CheckboxProps } from './components/Checkbox';

export { Switch } from './components/Switch';
export type { SwitchProps } from './components/Switch';

export { Dropdown } from './components/Dropdown';
export type { DropdownProps, DropdownOption } from './components/Dropdown';

export { Chip } from './components/Chip';
export type { ChipProps } from './components/Chip';

export { Card } from './components/Card';
export type { CardProps } from './components/Card';

export { Pill } from './components/Pill';
export type { PillProps } from './components/Pill';

export { ConfirmDialog } from './components/ConfirmDialog';
export type { ConfirmDialogProps } from './components/ConfirmDialog';

export { StatusBadge } from './components/StatusBadge';
export type { StatusBadgeProps } from './components/StatusBadge';

export { DataTable } from './components/DataTable';
export { DataTableFilterBar } from './components/DataTable';
export type {
  DataTableColumn,
  DataTableFilterBarProps,
  DataTableFilterDef,
  DataTableFilterValues,
  DataTableLoadMode,
  DataTableProps,
} from './components/DataTable';

export { Divider } from './components/Divider';
export type { DividerProps } from './components/Divider';

export { Label } from './components/Label';
export type { LabelProps } from './components/Label';

export { Link } from './components/Link';
export type { LinkProps } from './components/Link';

export { Loader } from './components/Loader';
export type { LoaderProps } from './components/Loader';

export { Tooltip } from './components/Tooltip';
export type { TooltipProps } from './components/Tooltip';

export { ToggleButtonGroup } from './components/ToggleButtonGroup';
export type { ToggleButtonGroupProps, ToggleOption } from './components/ToggleButtonGroup';

export { ToastHost } from './components/ToastHost';

export { EmptyState } from './components/EmptyState';
export type { EmptyStateProps } from './components/EmptyState';

export { StatTile } from './components/StatTile';
export type { StatTileProps } from './components/StatTile';

export { AppErrorBoundary } from './components/AppErrorBoundary';
export type { AppErrorBoundaryProps } from './components/AppErrorBoundary';

export { MfaQrCode } from './components/MfaQrCode';
export type { MfaQrCodeProps } from './components/MfaQrCode';

export { MfaSecretReveal } from './components/MfaSecretReveal';
export type { MfaSecretRevealProps } from './components/MfaSecretReveal';

export { MfaCodeField } from './components/MfaCodeField';
export type { MfaCodeFieldProps, MfaCodeMode } from './components/MfaCodeField';

export { MfaRecoveryCodesReveal } from './components/MfaRecoveryCodesReveal';
export type { MfaRecoveryCodesRevealProps } from './components/MfaRecoveryCodesReveal';

// Hooks
export { useDisclosure } from './hooks/useDisclosure';
export type { UseDisclosureReturn } from './hooks/useDisclosure';

export { usePagination } from './hooks/usePagination';
export type { UsePaginationReturn } from './hooks/usePagination';

export { useSortableColumns } from './hooks/useSortableColumns';
export type {
  ColumnDef,
  SortDirection,
  SortState,
  UseSortableColumnsReturn,
} from './hooks/useSortableColumns';

export { useTableFilters } from './hooks/useTableFilters';
export type { UseTableFiltersReturn } from './hooks/useTableFilters';

export { useInfiniteList } from './hooks/useInfiniteList';
export type { UseInfiniteListReturn } from './hooks/useInfiniteList';

export { useFormValidationState } from './hooks/useFormValidationState';

export { useCountdown } from './hooks/useCountdown';
export type { UseCountdownReturn } from './hooks/useCountdown';

export { useElapsedTime } from './hooks/useElapsedTime';
export type { UseElapsedTimeReturn } from './hooks/useElapsedTime';

export { useNow } from './hooks/useNow';

export { useDebouncedValue } from './hooks/useDebouncedValue';

export { useToast } from './hooks/useToast';
export type { UseToastReturn, ToastVariant } from './hooks/useToast';

// Error reporting utilities (frontend TDD §10 revision note, 2026-09-24)
export { buildClientErrorReport } from './utils/clientErrorReport';
export type { ClientErrorReport, ClientErrorReporter } from './utils/clientErrorReport';

export { installGlobalErrorReporting } from './utils/installGlobalErrorReporting';
export type { InstallGlobalErrorReportingOptions } from './utils/installGlobalErrorReporting';

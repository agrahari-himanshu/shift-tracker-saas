import { ReactNode, memo } from 'react';
import { SearchField } from '../SearchField';
import { Dropdown } from '../Dropdown';
import { DatePickerInput } from '../DatePickerInput';
import { Button } from '../Button';
import { ToolbarLeft, ToolbarRight, ToolbarRoot } from './DataTableFilterBar.styles';
import type { DataTableFilterDef, DataTableFilterValues } from './types';

export interface DataTableFilterBarProps<T> {
  filters: DataTableFilterDef<T>[];
  values: DataTableFilterValues;
  onChange: (key: string, value: string) => void;
  onReset?: () => void;
  activeFilterCount?: number;
}

/**
 * Table-toolbar filter row (marine-design-system.md, "Table Page Toolbar" —
 * `.table-toolbar`), composed entirely from existing `packages/ui`
 * `FormField` primitives (`SearchField`/`Dropdown`/`DatePickerInput`) rather
 * than a new input — pure, `React.memo`'d, no state of its own; the caller
 * (typically `useTableFilters`, via `DataTable`'s `filters`/`filterValues`/
 * `onFilterChange` props) owns `values`.
 *
 * TODO(frontend-engineer): the design system specifies pill-shaped `Filter`
 * triggers with a counter badge and an apply-on-confirm popper for table
 * toolbars specifically ("`Dropdown` … is for form fields only — never use
 * it in a table toolbar"), and that design system otherwise documents a
 * different component library (`@storable/ui`) than this repo's
 * `packages/ui`. This deliberately composes the existing FormField
 * primitives instead — see the frontend TDD §7.2 revision note (2026-09-24)
 * for the tradeoff. Revisit if/when a pill-trigger `Filter` primitive is
 * built in `packages/ui`.
 *
 * Exported standalone (not just used internally by `DataTable`) so a view
 * with genuinely server-side filtering (e.g. `AuditLogViewerView`) can adopt
 * the same toolbar without adopting `useTableFilters`' client-side model.
 */
export const DataTableFilterBar = memo(function DataTableFilterBar<T>({
  filters,
  values,
  onChange,
  onReset,
  activeFilterCount = 0,
}: DataTableFilterBarProps<T>) {
  if (filters.length === 0) return null;

  return (
    <ToolbarRoot>
      <ToolbarLeft>
        {filters.map((filter) => {
          const value = values[filter.key] ?? '';
          if (filter.kind === 'search') {
            return (
              <SearchField
                key={filter.key}
                label={filter.label}
                value={value}
                placeholder={filter.placeholder}
                onChange={(next) => onChange(filter.key, next)}
              />
            );
          }
          if (filter.kind === 'select') {
            return (
              <Dropdown
                key={filter.key}
                label={filter.label}
                value={value}
                options={filter.options}
                onChange={(next) => onChange(filter.key, Array.isArray(next) ? next[0] ?? '' : next)}
              />
            );
          }
          return (
            <DatePickerInput
              key={filter.key}
              label={filter.label}
              value={value}
              onChange={(next) => onChange(filter.key, next)}
            />
          );
        })}
      </ToolbarLeft>
      {onReset && activeFilterCount > 0 ? (
        <ToolbarRight>
          <Button variant="text" onClick={onReset}>
            Clear filters
          </Button>
        </ToolbarRight>
      ) : null}
    </ToolbarRoot>
  );
}) as <T>(props: DataTableFilterBarProps<T>) => ReactNode;

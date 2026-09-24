import { useCallback, useMemo, useState } from 'react';
import { useDebouncedValue } from '../useDebouncedValue';
import type { DataTableFilterDef, DataTableFilterValues } from '../../components/DataTable/types';

export interface UseTableFiltersReturn<T> {
  filterValues: DataTableFilterValues;
  setFilterValue: (key: string, value: string) => void;
  resetFilters: () => void;
  filteredRows: T[];
  activeFilterCount: number;
}

const DEFAULT_DEBOUNCE_MS = 250;

/**
 * Pure filter-state + derived-rows hook (frontend TDD §4.1) backing
 * `DataTable`'s `filters`/`filterValues`/`onFilterChange` props — parallel to
 * `useSortableColumns`/`usePagination`: takes the already-fetched `rows`
 * array, does no fetching itself, and owns the `useMemo` that derives
 * `filteredRows` (frontend TDD §7.1 — that responsibility belongs in the
 * hook, one layer above the pure component, not inside `DataTable`).
 *
 * Debounces the filter-value record at ~250ms (`opts.debounceMs`) before
 * recomputing `filteredRows` — the same figure and rationale §7.4 already
 * uses for coalescing WS events — so a search input stays responsive while
 * the (potentially large) derived array only recomputes once typing settles.
 */
export function useTableFilters<T>(
  rows: T[],
  filters: DataTableFilterDef<T>[],
  opts?: { debounceMs?: number },
): UseTableFiltersReturn<T> {
  const [filterValues, setFilterValues] = useState<DataTableFilterValues>({});
  const debouncedFilterValues = useDebouncedValue(filterValues, opts?.debounceMs ?? DEFAULT_DEBOUNCE_MS);

  const setFilterValue = useCallback((key: string, value: string) => {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilterValues({});
  }, []);

  const activeFilters = useMemo(
    () => filters.filter((filter) => (debouncedFilterValues[filter.key] ?? '') !== ''),
    [filters, debouncedFilterValues],
  );

  const filteredRows = useMemo(() => {
    if (activeFilters.length === 0) return rows;
    return rows.filter((row) => activeFilters.every((filter) => filter.matches(row, debouncedFilterValues[filter.key])));
  }, [rows, activeFilters, debouncedFilterValues]);

  return {
    filterValues,
    setFilterValue,
    resetFilters,
    filteredRows,
    activeFilterCount: activeFilters.length,
  };
}

import { useCallback, useMemo, useState } from 'react';

export interface ColumnDef<T> {
  key: keyof T & string;
  label: string;
  sortable?: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  key: string;
  direction: SortDirection;
}

export interface UseSortableColumnsReturn<T> {
  sortState: SortState | null;
  toggleSort: (key: string) => void;
  sortedRows: T[];
}

/**
 * Pure sort-state + derived-rows hook (frontend TDD §4.1) backing `DataTable`.
 * Takes the already-fetched rows array; does no fetching itself.
 */
export function useSortableColumns<T extends Record<string, unknown>>(
  _columns: ColumnDef<T>[],
  rows: T[],
  initialSort?: SortState,
): UseSortableColumnsReturn<T> {
  const [sortState, setSortState] = useState<SortState | null>(initialSort ?? null);

  const toggleSort = useCallback((key: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) return { key, direction: 'asc' };
      return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
    });
  }, []);

  const sortedRows = useMemo(() => {
    if (!sortState) return rows;
    const { key, direction } = sortState;
    const multiplier = direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const aVal = a[key] as string | number;
      const bVal = b[key] as string | number;
      if (aVal === bVal) return 0;
      return aVal > bVal ? multiplier : -multiplier;
    });
  }, [rows, sortState]);

  return { sortState, toggleSort, sortedRows };
}

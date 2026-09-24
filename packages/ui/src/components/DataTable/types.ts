import type { ReactNode } from 'react';
import type { DropdownOption } from '../Dropdown';

export interface DataTableColumn<T> {
  key: keyof T & string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => ReactNode;
  /**
   * Fixed column width (px number, or any CSS width string) — feeds a
   * `<colgroup>` in the virtualized path so `table-layout: fixed` can be
   * applied without column widths recomputing (and visibly jumping) as
   * different rows mount/unmount while scrolling. Optional: a virtualized
   * table with no column declaring a width keeps today's auto-layout
   * behavior unchanged.
   */
  width?: number | string;
  /** Text alignment for both the header and body cells of this column. */
  align?: 'left' | 'right';
}

/**
 * Mutually exclusive row-growth strategies (frontend TDD §7.2 revision note,
 * 2026-09-24) — deliberately one prop rather than independent
 * pagination/infinite-scroll props, so a caller can't render a pagination
 * footer inside an infinite-scroll viewport at the same time.
 *
 * - `'paginated'` — Prev/Next footer (today's `page`/`pageCount`/`onPageChange` behavior).
 * - `'infinite'` — a scroll sentinel that calls `onLoadMore` as it enters the viewport.
 * - `'none'` — render every row in `rows`, no footer.
 */
export type DataTableLoadMode = 'paginated' | 'infinite' | 'none';

/** Current value of every registered filter, keyed by `DataTableFilterDef.key`. An absent or empty-string value means that filter is inactive. */
export type DataTableFilterValues = Record<string, string>;

interface DataTableFilterDefBase<T> {
  key: string;
  label: string;
  /**
   * Caller-supplied predicate, deliberately not derived from a column key —
   * a table can be filterable on data that isn't itself a column (e.g.
   * `TimeLogsEditorView`'s only column is a `render`-only `TimeLogRow`), and
   * a filter set is independent of the column set. Only invoked when
   * `value` is non-empty.
   */
  matches: (row: T, value: string) => boolean;
}

export type DataTableFilterDef<T> =
  | (DataTableFilterDefBase<T> & { kind: 'search'; placeholder?: string })
  | (DataTableFilterDefBase<T> & { kind: 'select'; options: DropdownOption[] })
  | (DataTableFilterDefBase<T> & { kind: 'date' }); // value is 'YYYY-MM-DD', matching DatePickerInput

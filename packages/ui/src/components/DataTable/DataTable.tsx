import { ReactNode, memo, useEffect, useMemo, useRef } from 'react';
import { Table, TableBody, TableHead, Typography } from '@mui/material';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Loader } from '../Loader';
import { DataTableFilterBar } from './DataTableFilterBar';
import { DataTableFooter } from './DataTableFooter';
import {
  BodyCell,
  BodyRow,
  EmptyStateRoot,
  HeaderCell,
  HeaderRow,
  LoadMoreRoot,
  LoadMoreRow,
  NoResultsRow,
  SentinelRow,
  SortLabel,
  TableRoot,
  TableWrap,
  VirtualBodyRow,
  VirtualScrollBody,
  VirtualSpacerRow,
} from './DataTable.styles';
import type { SortState } from '../../hooks/useSortableColumns';
import type {
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
  DataTableLoadMode,
} from './types';

export type {
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
  DataTableLoadMode,
} from './types';

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  sortState?: SortState | null;
  onSortChange?: (key: string) => void;
  page?: number;
  pageCount?: number;
  onPageChange?: (page: number) => void;
  emptyMessage?: string;
  renderRowActions?: (row: T) => ReactNode;
  /**
   * Drop-in opt-in for large datasets (frontend TDD §7.2), backed by
   * `@tanstack/react-virtual` — the caller flips this once row count crosses
   * a threshold; the rows/columns/sort/pagination contract above is
   * identical either way. When true, only the rows in (or near) the visible
   * viewport are mounted; row heights are *measured* (via `measureElement`)
   * rather than assumed fixed, so variable-height row content (e.g.
   * `TimeLogRow`'s tooltip) still lays out correctly.
   */
  virtualize?: boolean;
  /**
   * Initial row-height guess (px) used only until a row is measured — not a
   * fixed-height assumption. Defaults to a `theme.spacing()`-derived value.
   * Only meaningful when `virtualize` is true.
   */
  estimateRowHeight?: number;
  /**
   * Bounded scroll-viewport height, in `theme.spacing()` units (matching the
   * unitless `theme.spacing(n)` convention used elsewhere in this file's
   * `.styles.ts`). Virtualization requires a fixed-height scroll container —
   * only meaningful when `virtualize` is true. Defaults to 60 (spacing units).
   */
  containerHeight?: number;
  /**
   * Client-side filter bar (frontend TDD §7.2 revision note, 2026-09-24) —
   * `matches` predicates run over `rows` one layer up, typically via
   * `useTableFilters` (§7.1: derived-rows memoization is the caller's job,
   * not this pure component's). `DataTable` renders the filter bar and, per
   * the design system's two-phase empty-state rule, keeps the filter bar and
   * column headers visible even when the active filters match zero rows.
   */
  filters?: DataTableFilterDef<T>[];
  filterValues?: DataTableFilterValues;
  onFilterChange?: (key: string, value: string) => void;
  onFiltersReset?: () => void;
  /** Shown in place of rows when `filters` are active and none match. */
  noResultsMessage?: string;
  /**
   * Mutually exclusive row-growth strategy — one prop rather than
   * independent pagination/infinite-scroll props, so a caller can't render
   * a pagination footer inside an infinite-scroll viewport at the same
   * time. Defaults to `'paginated'` when `page`/`pageCount`/`onPageChange`
   * are all supplied (today's behavior, unchanged), else `'none'`.
   */
  loadMode?: DataTableLoadMode;
  /** `loadMode="infinite"` only — whether more rows exist beyond the current `rows` slice. */
  hasMore?: boolean;
  /** `loadMode="infinite"` only — called when the trailing scroll sentinel enters the viewport. */
  onLoadMore?: () => void;
  /** `loadMode="infinite"` only — shows a centered loader below the current rows while the next chunk loads. */
  isLoadingMore?: boolean;
  /** Enables a "Showing N of M" readout in the pagination footer (`loadMode="paginated"` only). */
  totalCount?: number;
}

/**
 * Generic sortable/paginated table (frontend TDD §3.1) — rows/columns/callbacks
 * are props; the caller (a View, using `usePagination`/`useSortableColumns`) owns
 * the actual sort/page state and hands this component already-derived data.
 */
const DEFAULT_ESTIMATE_ROW_HEIGHT = 56;
const DEFAULT_CONTAINER_HEIGHT_UNITS = 60;
const DEFAULT_NO_RESULTS_MESSAGE = 'No results match the current filters.';
const INFINITE_SCROLL_ROOT_MARGIN = '200px';

export const DataTable = memo(function DataTable<T>({
  columns,
  rows,
  getRowKey,
  sortState,
  onSortChange,
  page,
  pageCount,
  onPageChange,
  emptyMessage = 'Nothing here yet.',
  renderRowActions,
  virtualize,
  estimateRowHeight = DEFAULT_ESTIMATE_ROW_HEIGHT,
  containerHeight = DEFAULT_CONTAINER_HEIGHT_UNITS,
  filters,
  filterValues,
  onFilterChange,
  onFiltersReset,
  noResultsMessage = DEFAULT_NO_RESULTS_MESSAGE,
  loadMode,
  hasMore = false,
  onLoadMore,
  isLoadingMore = false,
  totalCount,
}: DataTableProps<T>) {
  const scrollElementRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLTableRowElement | null>(null);

  const hasFilters = Boolean(filters && filters.length > 0);
  // Distinct from `hasFilters` above: whether a filter is actually narrowing
  // the result set right now, vs. just configured — every `DataTable` call
  // site now attaches a search filter unconditionally (frontend TDD §7.2
  // revision note, 2026-09-24), so a genuinely empty table (no rows have
  // ever existed) must still hit the never-had-data branch below rather
  // than being mistaken for "filtered to zero" just because filter defs
  // exist.
  const hasActiveFilters = Boolean(
    hasFilters &&
      (filters as DataTableFilterDef<T>[]).some((filter) => (filterValues?.[filter.key] ?? '') !== '')
  );
  const effectiveLoadMode: DataTableLoadMode =
    loadMode ??
    (typeof page === 'number' && typeof pageCount === 'number' && onPageChange
      ? 'paginated'
      : 'none');

  // Always called (rules of hooks) — only actually measures/scrolls when
  // `virtualize` is true and a scroll element is attached (`enabled` below).
  // Row heights come from `measureElement` (dynamic), not `estimateSize`
  // alone — `estimateSize` is only the guess used before a row's first
  // measurement settles, which matters for `TimeLogRow`'s tooltip content.
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: () => estimateRowHeight,
    overscan: 6,
    enabled: Boolean(virtualize),
  });

  const columnCount = columns.length + (renderRowActions ? 1 : 0);

  const hasColumnWidths = useMemo(() => columns.some((column) => column.width != null), [columns]);

  // Sentinel only mounts once the caller might plausibly want the next
  // chunk — i.e. there's a `loadMode="infinite"` in play, more rows exist,
  // and a handler is actually wired up.
  const showSentinel = effectiveLoadMode === 'infinite' && hasMore && Boolean(onLoadMore);

  useEffect(() => {
    if (!showSentinel) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore?.();
      },
      {
        root: virtualize ? scrollElementRef.current : null,
        rootMargin: INFINITE_SCROLL_ROOT_MARGIN,
      }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // `rows.length` re-runs this after a chunk loads (the sentinel row
    // remounts further down the list) and after a filter changes it.
  }, [showSentinel, onLoadMore, virtualize, rows.length]);

  // Never-had-data vs. filtered-to-zero (marine-design-system.md, "Empty
  // State — Two-Phase Pattern") — only the former replaces the whole shell;
  // the latter keeps the filter bar and column headers visible so the user
  // can see and adjust what's filtering everything out. Gated on
  // `hasActiveFilters`, not `hasFilters` — a table with a search box nobody
  // has typed into yet is still "never had data", not "filtered to zero".
  if (rows.length === 0 && !hasActiveFilters) {
    return (
      <EmptyStateRoot>
        <Typography variant="body2">{emptyMessage}</Typography>
      </EmptyStateRoot>
    );
  }

  const filterBar = hasFilters ? (
    <DataTableFilterBar
      filters={filters as DataTableFilterDef<T>[]}
      values={filterValues ?? {}}
      onChange={onFilterChange ?? (() => {})}
      onReset={onFiltersReset}
      activeFilterCount={
        (filters as DataTableFilterDef<T>[]).filter((f) => (filterValues?.[f.key] ?? '') !== '')
          .length
      }
    />
  ) : null;

  const headerRow = (isSticky: boolean) => (
    <HeaderRow>
      {columns.map((column) =>
        column.sortable && onSortChange ? (
          <HeaderCell key={column.key} align={column.align} $sticky={isSticky}>
            <SortLabel
              active={sortState?.key === column.key}
              direction={sortState?.key === column.key ? sortState.direction : 'asc'}
              onClick={() => onSortChange(column.key)}
            >
              {column.label}
            </SortLabel>
          </HeaderCell>
        ) : (
          <HeaderCell key={column.key} align={column.align} $sticky={isSticky}>
            {column.label}
          </HeaderCell>
        )
      )}
      {renderRowActions ? (
        <HeaderCell align="right" $sticky={isSticky}>
          Actions
        </HeaderCell>
      ) : null}
    </HeaderRow>
  );

  const cellsForRow = (row: T) => (
    <>
      {columns.map((column) => (
        <BodyCell key={column.key} align={column.align}>
          {column.render ? column.render(row) : String(row[column.key] ?? '')}
        </BodyCell>
      ))}
      {renderRowActions ? <BodyCell align="right">{renderRowActions(row)}</BodyCell> : null}
    </>
  );

  const colGroup = hasColumnWidths ? (
    <colgroup>
      {columns.map((column) => (
        <col
          key={column.key}
          style={{
            width: typeof column.width === 'number' ? `${column.width}px` : column.width,
          }}
        />
      ))}
      {renderRowActions ? <col /> : null}
    </colgroup>
  ) : null;

  const sentinelAndLoader = (
    <>
      {showSentinel ? (
        <SentinelRow ref={sentinelRef}>
          <BodyCell colSpan={columnCount} />
        </SentinelRow>
      ) : null}
      {isLoadingMore ? (
        <LoadMoreRow>
          <BodyCell colSpan={columnCount} sx={{ padding: 0 }}>
            <LoadMoreRoot>
              <Loader size="small" />
            </LoadMoreRoot>
          </BodyCell>
        </LoadMoreRow>
      ) : null}
    </>
  );

  const footer =
    effectiveLoadMode === 'paginated' &&
    typeof page === 'number' &&
    typeof pageCount === 'number' &&
    onPageChange &&
    rows.length > 0 ? (
      <DataTableFooter
        page={page}
        pageCount={pageCount}
        onPageChange={onPageChange}
        rowCount={rows.length}
        totalCount={totalCount}
      />
    ) : null;

  // Filtered-to-zero: keep the filter bar and column headers visible, per
  // the design system's two-phase empty-state rule, instead of collapsing
  // to `EmptyStateRoot` (which would hide the filter bar with no way to
  // clear it).
  if (rows.length === 0 && hasActiveFilters) {
    return (
      <TableWrap>
        {filterBar}
        <Table>
          <TableHead>{headerRow(false)}</TableHead>
        </Table>
        <NoResultsRow>
          <Typography variant="body2">{noResultsMessage}</Typography>
        </NoResultsRow>
      </TableWrap>
    );
  }

  if (virtualize) {
    const virtualItems = rowVirtualizer.getVirtualItems();
    const totalSize = rowVirtualizer.getTotalSize();
    const topSpacerHeight = virtualItems.length > 0 ? virtualItems[0].start : 0;
    const bottomSpacerHeight =
      virtualItems.length > 0 ? totalSize - virtualItems[virtualItems.length - 1].end : 0;
    const reachedEnd =
      virtualItems.length > 0 && virtualItems[virtualItems.length - 1].index === rows.length - 1;

    return (
      <TableRoot>
        {filterBar}
        <VirtualScrollBody
          ref={scrollElementRef}
          $containerHeight={containerHeight}
          $fixedLayout={hasColumnWidths}
        >
          <Table>
            {colGroup}
            <TableHead>{headerRow(true)}</TableHead>
            <TableBody>
              {topSpacerHeight > 0 ? (
                <VirtualSpacerRow $height={topSpacerHeight}>
                  <BodyCell colSpan={columnCount} />
                </VirtualSpacerRow>
              ) : null}
              {virtualItems.map((virtualItem) => {
                const row = rows[virtualItem.index];
                return (
                  <VirtualBodyRow
                    key={getRowKey(row)}
                    ref={rowVirtualizer.measureElement}
                    data-index={virtualItem.index}
                  >
                    {cellsForRow(row)}
                  </VirtualBodyRow>
                );
              })}
              {bottomSpacerHeight > 0 ? (
                <VirtualSpacerRow $height={bottomSpacerHeight}>
                  <BodyCell colSpan={columnCount} />
                </VirtualSpacerRow>
              ) : null}
              {reachedEnd ? sentinelAndLoader : null}
            </TableBody>
          </Table>
        </VirtualScrollBody>
        {footer}
      </TableRoot>
    );
  }

  return (
    <TableWrap>
      {filterBar}
      <Table>
        <TableHead>{headerRow(false)}</TableHead>
        <TableBody>
          {rows.map((row) => (
            <BodyRow key={getRowKey(row)}>{cellsForRow(row)}</BodyRow>
          ))}
          {sentinelAndLoader}
        </TableBody>
      </Table>
      {footer}
    </TableWrap>
  );
}) as <T>(props: DataTableProps<T>) => ReactNode;

import { ReactNode, memo, useRef } from 'react';
import { Table, TableBody, TableHead, Typography } from '@mui/material';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Button } from '../Button';
import {
  BodyCell,
  BodyRow,
  EmptyStateRoot,
  HeaderCell,
  HeaderRow,
  PaginationRoot,
  SortLabel,
  TableWrap,
  VirtualBodyRow,
  VirtualScrollBody,
  VirtualSpacerRow,
} from './DataTable.styles';
import type { SortState } from '../../hooks/useSortableColumns';

export interface DataTableColumn<T> {
  key: keyof T & string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => ReactNode;
}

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
}

/**
 * Generic sortable/paginated table (frontend TDD §3.1) — rows/columns/callbacks
 * are props; the caller (a View, using `usePagination`/`useSortableColumns`) owns
 * the actual sort/page state and hands this component already-derived data.
 */
const DEFAULT_ESTIMATE_ROW_HEIGHT = 56;
const DEFAULT_CONTAINER_HEIGHT_UNITS = 60;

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
}: DataTableProps<T>) {
  const scrollElementRef = useRef<HTMLDivElement | null>(null);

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

  if (rows.length === 0) {
    return (
      <EmptyStateRoot>
        <Typography variant="body2">{emptyMessage}</Typography>
      </EmptyStateRoot>
    );
  }

  const headerRow = (
    <HeaderRow>
      {columns.map((column) =>
        column.sortable && onSortChange ? (
          <HeaderCell key={column.key}>
            <SortLabel
              active={sortState?.key === column.key}
              direction={sortState?.key === column.key ? sortState.direction : 'asc'}
              onClick={() => onSortChange(column.key)}
            >
              {column.label}
            </SortLabel>
          </HeaderCell>
        ) : (
          <HeaderCell key={column.key}>{column.label}</HeaderCell>
        ),
      )}
      {renderRowActions ? <HeaderCell align="right">Actions</HeaderCell> : null}
    </HeaderRow>
  );

  const cellsForRow = (row: T) => (
    <>
      {columns.map((column) => (
        <BodyCell key={column.key}>{column.render ? column.render(row) : String(row[column.key] ?? '')}</BodyCell>
      ))}
      {renderRowActions ? <BodyCell align="right">{renderRowActions(row)}</BodyCell> : null}
    </>
  );

  const paginationControls =
    typeof page === 'number' && typeof pageCount === 'number' && onPageChange ? (
      <PaginationRoot>
        <Typography variant="caption">
          Page {page + 1} of {Math.max(pageCount, 1)}
        </Typography>
        <Button variant="text" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <Button variant="text" disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </PaginationRoot>
    ) : null;

  if (virtualize) {
    const virtualItems = rowVirtualizer.getVirtualItems();
    const totalSize = rowVirtualizer.getTotalSize();
    const topSpacerHeight = virtualItems.length > 0 ? virtualItems[0].start : 0;
    const bottomSpacerHeight = virtualItems.length > 0 ? totalSize - virtualItems[virtualItems.length - 1].end : 0;
    const columnCount = columns.length + (renderRowActions ? 1 : 0);

    return (
      <VirtualScrollBody ref={scrollElementRef} $containerHeight={containerHeight}>
        <Table>
          <TableHead>{headerRow}</TableHead>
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
          </TableBody>
        </Table>
        {paginationControls}
      </VirtualScrollBody>
    );
  }

  return (
    <TableWrap>
      <Table>
        <TableHead>{headerRow}</TableHead>
        <TableBody>
          {rows.map((row) => (
            <BodyRow key={getRowKey(row)}>{cellsForRow(row)}</BodyRow>
          ))}
        </TableBody>
      </Table>
      {paginationControls}
    </TableWrap>
  );
}) as <T>(props: DataTableProps<T>) => ReactNode;

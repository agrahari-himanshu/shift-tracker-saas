import { ReactNode, memo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Button } from '../Button';
import { EmptyStateRoot, SortLabel, PaginationRoot } from './DataTable.styles';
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
   * Drop-in opt-in for large datasets (frontend TDD §7.2) — the caller flips this
   * once row count crosses a threshold; the rows/columns/sort/pagination contract
   * above is identical either way. Not yet backed by a virtualized renderer (open
   * question, frontend TDD §10) — no Phase 1 list is large enough to need it.
   */
  virtualize?: boolean;
}

/**
 * Generic sortable/paginated table (frontend TDD §3.1) — rows/columns/callbacks
 * are props; the caller (a View, using `usePagination`/`useSortableColumns`) owns
 * the actual sort/page state and hands this component already-derived data.
 */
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
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <EmptyStateRoot>
        <Typography variant="body2">{emptyMessage}</Typography>
      </EmptyStateRoot>
    );
  }

  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {columns.map((column) =>
              column.sortable && onSortChange ? (
                <TableCell key={column.key}>
                  <SortLabel
                    active={sortState?.key === column.key}
                    direction={sortState?.key === column.key ? sortState.direction : 'asc'}
                    onClick={() => onSortChange(column.key)}
                  >
                    {column.label}
                  </SortLabel>
                </TableCell>
              ) : (
                <TableCell key={column.key}>{column.label}</TableCell>
              ),
            )}
            {renderRowActions ? <TableCell align="right">Actions</TableCell> : null}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowKey(row)}>
              {columns.map((column) => (
                <TableCell key={column.key}>
                  {column.render ? column.render(row) : String(row[column.key] ?? '')}
                </TableCell>
              ))}
              {renderRowActions ? <TableCell align="right">{renderRowActions(row)}</TableCell> : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {typeof page === 'number' && typeof pageCount === 'number' && onPageChange ? (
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
      ) : null}
    </TableContainer>
  );
}) as <T>(props: DataTableProps<T>) => ReactNode;

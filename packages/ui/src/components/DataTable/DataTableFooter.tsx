import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '../Button';
import { PaginationRange, PaginationRoot } from './DataTable.styles';

export interface DataTableFooterProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Currently-rendered row count, used with `totalCount` for the "Showing N of M" readout. */
  rowCount: number;
  totalCount?: number;
}

/**
 * Prev/Next pagination footer, extracted out of `DataTable.tsx` (frontend
 * TDD §7.2 revision note, 2026-09-24) so it can be rendered *outside* the
 * virtualized path's scrolling region — otherwise it scrolls away with the
 * rows instead of staying pinned below the viewport. Pure, presentational;
 * `page`/`onPageChange` are owned by the caller, same as today.
 */
export const DataTableFooter = memo(function DataTableFooter({
  page,
  pageCount,
  onPageChange,
  rowCount,
  totalCount,
}: DataTableFooterProps) {
  return (
    <PaginationRoot>
      {typeof totalCount === 'number' ? (
        <PaginationRange>
          Showing {rowCount} of {totalCount}
        </PaginationRange>
      ) : null}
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
  );
});

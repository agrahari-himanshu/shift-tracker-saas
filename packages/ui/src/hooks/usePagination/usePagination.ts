import { useCallback, useMemo, useState } from 'react';

export interface UsePaginationReturn {
  page: number;
  setPage: (page: number) => void;
  pageCount: number;
  offset: number;
}

/**
 * Pure pagination-state hook (frontend TDD §4.1) — takes a total row count and page
 * size, owns the current page index, clamps out-of-range page requests. No fetching.
 */
export function usePagination(totalCount: number, pageSize: number): UsePaginationReturn {
  const [page, setPageState] = useState(0);

  const pageCount = useMemo(() => {
    if (pageSize <= 0) return 0;
    return Math.max(0, Math.ceil(totalCount / pageSize));
  }, [totalCount, pageSize]);

  const setPage = useCallback(
    (next: number) => {
      const maxPage = Math.max(0, pageCount - 1);
      setPageState(Math.min(Math.max(0, next), maxPage));
    },
    [pageCount],
  );

  const offset = page * pageSize;

  return { page, setPage, pageCount, offset };
}

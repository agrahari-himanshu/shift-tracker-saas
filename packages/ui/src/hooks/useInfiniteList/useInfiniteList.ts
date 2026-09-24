import { useCallback, useEffect, useMemo, useState } from 'react';

export interface UseInfiniteListReturn<T> {
  visibleRows: T[];
  hasMore: boolean;
  loadMore: () => void;
  reset: () => void;
}

const DEFAULT_CHUNK_SIZE = 50;

/**
 * Pure progressive-reveal hook (frontend TDD §4.1) backing `DataTable`'s
 * `loadMode="infinite"` — client-side windowing only (no backend list
 * endpoint accepts a page/cursor param today, per backend TDD §5/§18.2), so
 * this simply reveals more of the already-fetched `rows` array on demand,
 * the same "caller already has the data, hook only derives a view of it"
 * shape as `usePagination`/`useSortableColumns`.
 *
 * Resets its reveal window whenever the `rows` array reference changes —
 * without this, applying a filter (a new `rows` array) while scrolled deep
 * into a previous window would leave the user looking at a stale slice.
 */
export function useInfiniteList<T>(rows: T[], chunkSize: number = DEFAULT_CHUNK_SIZE): UseInfiniteListReturn<T> {
  const [visibleCount, setVisibleCount] = useState(chunkSize);

  useEffect(() => {
    setVisibleCount(chunkSize);
  }, [rows, chunkSize]);

  const visibleRows = useMemo(() => rows.slice(0, visibleCount), [rows, visibleCount]);
  const hasMore = visibleCount < rows.length;

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + chunkSize, rows.length));
  }, [chunkSize, rows.length]);

  const reset = useCallback(() => {
    setVisibleCount(chunkSize);
  }, [chunkSize]);

  return { visibleRows, hasMore, loadMore, reset };
}

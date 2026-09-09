import { useEffect, useState } from 'react';

/**
 * Pure hook (frontend TDD §4.1) — debounces `value`, re-emitting only after
 * `delayMs` of no further change. Used to coalesce same-type WS events
 * (frontend TDD §7.4) before a raw context triggers a refetch.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

import { useMemo } from 'react';
import { toastStore, ToastVariant } from './toastStore';

export interface UseToastReturn {
  show: (message: string, variant?: ToastVariant) => void;
}

/**
 * Pure hook (frontend TDD §4.1) — any component reporting a success/error
 * toast without prop-drilling a callback. `show` is a stable reference
 * (bound directly to the module-level store) so effects that depend on
 * `useToast()`'s return value don't re-subscribe every render.
 */
export function useToast(): UseToastReturn {
  return useMemo(() => ({ show: toastStore.show }), []);
}

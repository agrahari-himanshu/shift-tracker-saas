export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
}

let toasts: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/**
 * Module-level pub/sub store backing `useToast`/`ToastHost` (frontend TDD
 * §3.1/§4.1) — every `useToast()` caller writes here; `ToastHost` is the one
 * reader, via `useSyncExternalStore`. Not exported from the package index —
 * `useToast`/`ToastHost` are the only public surface.
 */
export const toastStore = {
  show(message: string, variant: ToastVariant = 'info'): void {
    toasts = [...toasts, { id: nextId++, message, variant }];
    emit();
  },
  dismiss(id: number): void {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
  },
  getSnapshot(): ToastMessage[] {
    return toasts;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

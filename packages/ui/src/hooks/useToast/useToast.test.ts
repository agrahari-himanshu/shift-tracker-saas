import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useToast } from './useToast';
import { toastStore } from './toastStore';

describe('useToast', () => {
  beforeEach(() => {
    toastStore.getSnapshot().forEach((t) => toastStore.dismiss(t.id));
  });

  it('returns a stable show function across renders', () => {
    const { result, rerender } = renderHook(() => useToast());
    const first = result.current.show;
    rerender();
    expect(result.current.show).toBe(first);
  });

  it('show() pushes a toast into the shared store', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.show('Saved', 'success');
    });
    const snapshot = toastStore.getSnapshot();
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]).toMatchObject({ message: 'Saved', variant: 'success' });
  });

  it('defaults variant to "info"', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.show('Hello');
    });
    expect(toastStore.getSnapshot()[0].variant).toBe('info');
  });
});

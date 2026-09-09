import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the initial value immediately', () => {
    const { result } = renderHook(() => useDebouncedValue('a', 250));
    expect(result.current).toBe('a');
  });

  it('does not update before the delay elapses', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
      initialProps: { value: 0 },
    });
    rerender({ value: 1 });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(0);
  });

  it('updates to the latest value after the delay elapses', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
      initialProps: { value: 0 },
    });
    rerender({ value: 1 });
    rerender({ value: 2 });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toBe(2);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCountdown } from './useCountdown';

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes remaining minutes/seconds from a future expiry', () => {
    const expiresAt = new Date('2026-09-08T12:10:00.000Z').toISOString();
    const { result } = renderHook(() => useCountdown(expiresAt));

    expect(result.current.minutes).toBe(10);
    expect(result.current.seconds).toBe(0);
    expect(result.current.formatted).toBe('10:00');
    expect(result.current.isExpired).toBe(false);
  });

  it('ticks down every second', () => {
    const expiresAt = new Date('2026-09-08T12:00:05.000Z').toISOString();
    const { result } = renderHook(() => useCountdown(expiresAt));

    expect(result.current.formatted).toBe('0:05');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.formatted).toBe('0:04');

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current.formatted).toBe('0:00');
    expect(result.current.isExpired).toBe(true);
  });

  it('clamps to zero and marks expired once the target time has passed', () => {
    const expiresAt = new Date('2026-09-08T11:59:00.000Z').toISOString();
    const { result } = renderHook(() => useCountdown(expiresAt));

    expect(result.current.minutes).toBe(0);
    expect(result.current.seconds).toBe(0);
    expect(result.current.isExpired).toBe(true);
  });

  it('is expired with a zeroed display when target is null', () => {
    const { result } = renderHook(() => useCountdown(null));

    expect(result.current.formatted).toBe('0:00');
    expect(result.current.isExpired).toBe(true);
  });

  it('stops ticking (no interval leak) after unmount', () => {
    const expiresAt = new Date('2026-09-08T12:00:05.000Z').toISOString();
    const { result, unmount } = renderHook(() => useCountdown(expiresAt));
    unmount();

    // Should not throw / no pending timer errors when advancing after unmount.
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(result.current.formatted).toBe('0:05');
  });

  it('resets the countdown when the target changes', () => {
    const first = new Date('2026-09-08T12:00:05.000Z').toISOString();
    const second = new Date('2026-09-08T12:00:20.000Z').toISOString();
    const { result, rerender } = renderHook(({ target }) => useCountdown(target), {
      initialProps: { target: first },
    });
    expect(result.current.formatted).toBe('0:05');

    rerender({ target: second });
    expect(result.current.formatted).toBe('0:20');
  });
});

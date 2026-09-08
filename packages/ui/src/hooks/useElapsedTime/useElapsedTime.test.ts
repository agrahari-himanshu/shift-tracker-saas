import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useElapsedTime } from './useElapsedTime';

describe('useElapsedTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns zero elapsed when startIso is null', () => {
    const { result } = renderHook(() => useElapsedTime(null));
    expect(result.current.totalSeconds).toBe(0);
    expect(result.current.formatted).toBe('0:00');
  });

  it('computes elapsed minutes/seconds from a past start time', () => {
    const startedAt = new Date('2026-09-08T11:50:00.000Z').toISOString();
    const { result } = renderHook(() => useElapsedTime(startedAt));

    expect(result.current.totalSeconds).toBe(600);
    expect(result.current.formatted).toBe('10:00');
  });

  it('ticks up every second', () => {
    const startedAt = new Date('2026-09-08T11:59:55.000Z').toISOString();
    const { result } = renderHook(() => useElapsedTime(startedAt));

    expect(result.current.formatted).toBe('0:05');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.formatted).toBe('0:06');

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current.formatted).toBe('0:10');
  });

  it('formats hours when elapsed exceeds 60 minutes', () => {
    const startedAt = new Date('2026-09-08T10:30:00.000Z').toISOString();
    const { result } = renderHook(() => useElapsedTime(startedAt));

    expect(result.current.totalSeconds).toBe(90 * 60);
    expect(result.current.formatted).toBe('1:30:00');
  });

  it('clamps to zero if startIso is somehow in the future', () => {
    const startedAt = new Date('2026-09-08T12:05:00.000Z').toISOString();
    const { result } = renderHook(() => useElapsedTime(startedAt));
    expect(result.current.totalSeconds).toBe(0);
    expect(result.current.formatted).toBe('0:00');
  });
});

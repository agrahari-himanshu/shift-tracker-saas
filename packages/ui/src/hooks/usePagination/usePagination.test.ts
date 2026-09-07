import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePagination } from './usePagination';

describe('usePagination', () => {
  it.each([
    { totalCount: 0, pageSize: 10, expectedPageCount: 0 },
    { totalCount: 10, pageSize: 10, expectedPageCount: 1 },
    { totalCount: 11, pageSize: 10, expectedPageCount: 2 },
    { totalCount: 25, pageSize: 10, expectedPageCount: 3 },
  ])('computes pageCount for $totalCount rows at pageSize $pageSize', ({ totalCount, pageSize, expectedPageCount }) => {
    const { result } = renderHook(() => usePagination(totalCount, pageSize));
    expect(result.current.pageCount).toBe(expectedPageCount);
  });

  it('starts on page 0 with offset 0', () => {
    const { result } = renderHook(() => usePagination(25, 10));
    expect(result.current.page).toBe(0);
    expect(result.current.offset).toBe(0);
  });

  it('computes offset from the current page', () => {
    const { result } = renderHook(() => usePagination(25, 10));
    act(() => result.current.setPage(2));
    expect(result.current.page).toBe(2);
    expect(result.current.offset).toBe(20);
  });

  it('clamps setPage to the valid page range', () => {
    const { result } = renderHook(() => usePagination(25, 10));
    act(() => result.current.setPage(99));
    expect(result.current.page).toBe(2);
    act(() => result.current.setPage(-5));
    expect(result.current.page).toBe(0);
  });
});

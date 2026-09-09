import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { ShiftProvider, useShiftContext } from './ShiftContext';

describe('ShiftContext', () => {
  it('starts with an empty shift list and isLoading false', () => {
    const { result } = renderHook(() => useShiftContext(), { wrapper: ShiftProvider });
    expect(result.current.shifts).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });
});

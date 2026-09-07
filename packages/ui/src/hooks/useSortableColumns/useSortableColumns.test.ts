import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSortableColumns, ColumnDef } from './useSortableColumns';

interface Row {
  id: string;
  name: string;
  age: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'age', label: 'Age', sortable: true },
];

const rows: Row[] = [
  { id: '1', name: 'Charlie', age: 40 },
  { id: '2', name: 'Alice', age: 20 },
  { id: '3', name: 'Bob', age: 30 },
];

describe('useSortableColumns', () => {
  it('returns rows unsorted with no initial sort', () => {
    const { result } = renderHook(() => useSortableColumns(columns, rows));
    expect(result.current.sortedRows.map((r) => r.id)).toEqual(['1', '2', '3']);
  });

  it('sorts ascending by the given column', () => {
    const { result } = renderHook(() => useSortableColumns(columns, rows, { key: 'name', direction: 'asc' }));
    expect(result.current.sortedRows.map((r) => r.name)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it.each([
    { key: 'age', direction: 'asc' as const, expected: [20, 30, 40] },
    { key: 'age', direction: 'desc' as const, expected: [40, 30, 20] },
  ])('sorts by $key $direction', ({ key, direction, expected }) => {
    const { result } = renderHook(() => useSortableColumns(columns, rows, { key, direction }));
    expect(result.current.sortedRows.map((r) => r.age)).toEqual(expected);
  });

  it('toggleSort flips direction on the same column and resets on a new one', () => {
    const { result } = renderHook(() => useSortableColumns(columns, rows));
    act(() => result.current.toggleSort('name'));
    expect(result.current.sortState).toEqual({ key: 'name', direction: 'asc' });
    act(() => result.current.toggleSort('name'));
    expect(result.current.sortState).toEqual({ key: 'name', direction: 'desc' });
    act(() => result.current.toggleSort('age'));
    expect(result.current.sortState).toEqual({ key: 'age', direction: 'asc' });
  });
});

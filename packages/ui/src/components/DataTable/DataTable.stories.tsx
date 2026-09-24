import type { Meta, StoryObj } from '@storybook/react';
import { DataTable, DataTableColumn } from './DataTable';
import type { DataTableFilterDef } from './types';
import { usePagination } from '../../hooks/usePagination';
import { useTableFilters } from '../../hooks/useTableFilters';
import { useInfiniteList } from '../../hooks/useInfiniteList';
import { useState } from 'react';
import { Button } from '../Button';

interface Row {
  id: string;
  name: string;
  status: string;
}

const columns: DataTableColumn<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'status', label: 'Status' },
];

const rows: Row[] = [
  { id: '1', name: 'Acme Co', status: 'ACTIVE' },
  { id: '2', name: 'Beta Inc', status: 'SUSPENDED' },
];

const meta: Meta<typeof DataTable> = {
  title: 'Components/DataTable',
  component: DataTable,
};
export default meta;

type Story = StoryObj<typeof DataTable<Row>>;

export const Default: Story = {
  args: { columns, rows, getRowKey: (row: Row) => row.id },
};

export const Empty: Story = {
  args: { columns, rows: [], getRowKey: (row: Row) => row.id, emptyMessage: 'No companies yet' },
};

const largeRows: Row[] = Array.from({ length: 500 }, (_, index) => ({
  id: `row-${index}`,
  name: `Staff Member ${index}`,
  status: index % 3 === 0 ? 'ACTIVE' : index % 3 === 1 ? 'SUSPENDED' : 'PENDING',
}));

/**
 * Demonstrates the `virtualize` opt-in (frontend TDD §7.2) against a 500-row
 * dataset — only rows near the visible viewport are mounted, with row
 * heights measured (not assumed fixed) via `@tanstack/react-virtual`'s
 * `measureElement`. `containerHeight` bounds the scroll viewport.
 */
export const VirtualizedLargeDataset: Story = {
  args: {
    columns,
    rows: largeRows,
    getRowKey: (row: Row) => row.id,
    virtualize: true,
    containerHeight: 60,
  },
};

/**
 * Row actions rendered via `renderRowActions`, alongside fixed column
 * widths/alignment (`DataTableColumn.width`/`align`) — exercises the
 * `<colgroup>`/`table-layout: fixed` path shared with the virtualized story.
 */
const widthColumns: DataTableColumn<Row>[] = [
  { key: 'name', label: 'Name', sortable: true, width: 240 },
  { key: 'status', label: 'Status', width: 160, align: 'right' },
];

export const WithRowActionsAndColumnWidths: Story = {
  args: {
    columns: widthColumns,
    rows,
    getRowKey: (row: Row) => row.id,
    renderRowActions: (row: Row) => <Button variant="text">Suspend {row.name}</Button>,
  },
};

/**
 * `loadMode="paginated"` (the default when `page`/`pageCount`/`onPageChange`
 * are supplied) driven by `usePagination`, the same hook a real View uses —
 * demonstrates the "Showing N of M" readout via `totalCount`.
 */
const paginationRows: Row[] = Array.from({ length: 23 }, (_, index) => ({
  id: `row-${index}`,
  name: `Restaurant ${index + 1}`,
  status: index % 2 === 0 ? 'ACTIVE' : 'SUSPENDED',
}));

function PaginatedExample() {
  const pageSize = 5;
  const { page, setPage, pageCount } = usePagination(paginationRows.length, pageSize);
  const pageRows = paginationRows.slice(page * pageSize, page * pageSize + pageSize);

  return (
    <DataTable
      columns={columns}
      rows={pageRows}
      getRowKey={(row) => row.id}
      page={page}
      pageCount={pageCount}
      onPageChange={setPage}
      totalCount={paginationRows.length}
    />
  );
}

export const Paginated: Story = {
  render: () => <PaginatedExample />,
};

/**
 * `filters` (search/select/date) driven by `useTableFilters`, matching the
 * same client-side model a caller like `TimeLogsEditorView` uses — includes
 * the "Clear filters" action once a filter is active.
 */
const filterableRows: Row[] = [
  { id: '1', name: 'Acme Co', status: 'ACTIVE' },
  { id: '2', name: 'Beta Inc', status: 'SUSPENDED' },
  { id: '3', name: 'Cobalt LLC', status: 'ACTIVE' },
  { id: '4', name: 'Delta Group', status: 'PENDING' },
];

const rowFilters: DataTableFilterDef<Row>[] = [
  {
    key: 'search',
    kind: 'search',
    label: 'Search',
    placeholder: 'Search by name…',
    matches: (row, value) => row.name.toLowerCase().includes(value.toLowerCase()),
  },
  {
    key: 'status',
    kind: 'select',
    label: 'Status',
    options: [
      { label: 'Active', value: 'ACTIVE' },
      { label: 'Suspended', value: 'SUSPENDED' },
      { label: 'Pending', value: 'PENDING' },
    ],
    matches: (row, value) => row.status === value,
  },
];

function WithFiltersExample() {
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } =
    useTableFilters(filterableRows, rowFilters);

  return (
    <DataTable
      columns={columns}
      rows={filteredRows}
      getRowKey={(row) => row.id}
      filters={rowFilters}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
    />
  );
}

export const WithFilters: Story = {
  render: () => <WithFiltersExample />,
};

/**
 * Pre-filled search value — shows the `SearchField` clear affordance
 * (frontend TDD §7.2 revision note, 2026-09-24) alongside the placeholder
 * fix that lets `WithFilters` above actually render "Search by name…".
 */
function WithSearchValuePrefilledExample() {
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ search: 'co' });
  const setFilterValue = (key: string, value: string) =>
    setFilterValues((prev) => ({ ...prev, [key]: value }));
  const filteredRows = filterableRows.filter((row) =>
    rowFilters.every((filter) => {
      const value = filterValues[filter.key] ?? '';
      return value === '' || filter.matches(row, value);
    })
  );

  return (
    <DataTable
      columns={columns}
      rows={filteredRows}
      getRowKey={(row) => row.id}
      filters={rowFilters}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={() => setFilterValues({})}
    />
  );
}

export const WithSearchValuePrefilled: Story = {
  render: () => <WithSearchValuePrefilledExample />,
};

/**
 * The design system's two-phase empty state (marine-design-system.md, "Empty
 * State — Two-Phase Pattern") — active filters that match zero rows keep the
 * filter bar and column headers visible, unlike the never-had-data `Empty`
 * story above.
 */
export const FilteredToNoResults: Story = {
  args: {
    columns,
    rows: [],
    getRowKey: (row: Row) => row.id,
    filters: rowFilters,
    filterValues: { search: 'no such company' },
    onFilterChange: () => {},
    noResultsMessage: 'No results match the current filters.',
  },
};

/**
 * `loadMode="infinite"` driven by `useInfiniteList` — the trailing scroll
 * sentinel calls `loadMore` as it enters the viewport; `isLoadingMore` shows
 * a centered loader below the current rows while the next chunk "loads".
 */
const infiniteRows: Row[] = Array.from({ length: 120 }, (_, index) => ({
  id: `row-${index}`,
  name: `Employee ${index + 1}`,
  status: index % 3 === 0 ? 'ACTIVE' : index % 3 === 1 ? 'SUSPENDED' : 'PENDING',
}));

function InfiniteScrollExample() {
  const { visibleRows, hasMore, loadMore } = useInfiniteList(infiniteRows, 20);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const handleLoadMore = () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      loadMore();
      setIsLoadingMore(false);
    }, 400);
  };

  return (
    <DataTable
      columns={columns}
      rows={visibleRows}
      getRowKey={(row) => row.id}
      loadMode="infinite"
      hasMore={hasMore}
      onLoadMore={handleLoadMore}
      isLoadingMore={isLoadingMore}
      containerHeight={40}
      virtualize
    />
  );
}

export const InfiniteScroll: Story = {
  render: () => <InfiniteScrollExample />,
};

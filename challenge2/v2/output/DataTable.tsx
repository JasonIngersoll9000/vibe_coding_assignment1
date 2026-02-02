import React, { useState, useMemo, useCallback } from 'react';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Sort direction for columns
 */
export type SortDirection = 'asc' | 'desc' | null;

/**
 * Available page size options
 */
export type PageSizeOption = 5 | 10 | 25;

/**
 * Column definition for the data table
 * @template T - The type of data row
 */
export interface ColumnDefinition<T> {
  /** Unique identifier for the column */
  id: string;
  /** Header text to display */
  header: string;
  /** Function to access the cell value from a row */
  accessor: (row: T) => unknown;
  /** Whether this column is sortable (default: true) */
  sortable?: boolean;
  /** Whether this column is searchable (default: true) */
  searchable?: boolean;
  /** Optional custom render function for cell content */
  render?: (value: unknown, row: T) => React.ReactNode;
  /** Optional width for the column */
  width?: string | number;
}

/**
 * Props for the DataTable component
 * @template T - The type of data row
 */
export interface DataTableProps<T> {
  /** Array of data rows to display */
  data: T[];
  /** Column definitions */
  columns: ColumnDefinition<T>[];
  /** Initial page size (default: 10) */
  initialPageSize?: PageSizeOption;
  /** Whether to show the filter input (default: true) */
  showFilter?: boolean;
  /** Whether to show pagination controls (default: true) */
  showPagination?: boolean;
  /** Placeholder text for filter input */
  filterPlaceholder?: string;
  /** Custom class name for the table container */
  className?: string;
  /** Callback when a row is clicked */
  onRowClick?: (row: T, index: number) => void;
  /** Function to generate a unique key for each row */
  getRowKey: (row: T, index: number) => string | number;
  /** Text to display when no data matches filters */
  emptyMessage?: string;
}

/**
 * Internal sort state
 */
interface SortState {
  columnId: string | null;
  direction: SortDirection;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Compare two values for sorting
 */
function compareValues(a: unknown, b: unknown, direction: SortDirection): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;

  const multiplier = direction === 'desc' ? -1 : 1;

  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b) * multiplier;
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return (a - b) * multiplier;
  }

  if (a instanceof Date && b instanceof Date) {
    return (a.getTime() - b.getTime()) * multiplier;
  }

  // Fallback: convert to string and compare
  return String(a).localeCompare(String(b)) * multiplier;
}

/**
 * Check if a value matches the search query
 */
function valueMatchesSearch(value: unknown, query: string): boolean {
  if (value === null || value === undefined) return false;
  return String(value).toLowerCase().includes(query.toLowerCase());
}

// ============================================================================
// Styles
// ============================================================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '14px',
  },
  controls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  filterInput: {
    padding: '8px 12px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '14px',
    minWidth: '250px',
    outline: 'none',
  },
  pageSizeSelect: {
    padding: '8px 12px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '14px',
    cursor: 'pointer',
    backgroundColor: 'white',
  },
  tableWrapper: {
    overflowX: 'auto',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    backgroundColor: 'white',
  },
  th: {
    padding: '12px 16px',
    textAlign: 'left' as const,
    fontWeight: 600,
    backgroundColor: '#f9fafb',
    borderBottom: '2px solid #e5e7eb',
    whiteSpace: 'nowrap' as const,
    userSelect: 'none' as const,
  },
  thSortable: {
    cursor: 'pointer',
  },
  thContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  sortIndicator: {
    display: 'inline-flex',
    flexDirection: 'column' as const,
    fontSize: '10px',
    lineHeight: 1,
    color: '#9ca3af',
  },
  sortIndicatorActive: {
    color: '#2563eb',
  },
  td: {
    padding: '12px 16px',
    borderBottom: '1px solid #e5e7eb',
  },
  trHover: {
    backgroundColor: '#f9fafb',
  },
  pagination: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '16px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  paginationInfo: {
    color: '#6b7280',
  },
  paginationButtons: {
    display: 'flex',
    gap: '4px',
  },
  paginationButton: {
    padding: '8px 12px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    backgroundColor: 'white',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'all 0.15s',
  },
  paginationButtonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  paginationButtonActive: {
    backgroundColor: '#2563eb',
    color: 'white',
    borderColor: '#2563eb',
  },
  emptyRow: {
    textAlign: 'center' as const,
    color: '#6b7280',
    padding: '48px 16px',
  },
};

// ============================================================================
// Sub-Components
// ============================================================================

interface SortIndicatorProps {
  direction: SortDirection;
  isActive: boolean;
}

const SortIndicator: React.FC<SortIndicatorProps> = ({ direction, isActive }) => (
  <span
    style={{
      ...styles.sortIndicator,
      ...(isActive ? styles.sortIndicatorActive : {}),
    }}
  >
    <span style={{ opacity: isActive && direction === 'asc' ? 1 : 0.3 }}>▲</span>
    <span style={{ opacity: isActive && direction === 'desc' ? 1 : 0.3 }}>▼</span>
  </span>
);

// ============================================================================
// Main Component
// ============================================================================

/**
 * A generic, reusable data table component with sorting, filtering, and pagination.
 * 
 * @template T - The type of data row
 * @example
 * ```tsx
 * interface User {
 *   id: number;
 *   name: string;
 *   email: string;
 * }
 * 
 * const columns: ColumnDefinition<User>[] = [
 *   { id: 'name', header: 'Name', accessor: (row) => row.name },
 *   { id: 'email', header: 'Email', accessor: (row) => row.email },
 * ];
 * 
 * <DataTable
 *   data={users}
 *   columns={columns}
 *   getRowKey={(row) => row.id}
 * />
 * ```
 */
export function DataTable<T>({
  data,
  columns,
  initialPageSize = 10,
  showFilter = true,
  showPagination = true,
  filterPlaceholder = 'Search...',
  className,
  onRowClick,
  getRowKey,
  emptyMessage = 'No data found',
}: DataTableProps<T>): React.ReactElement {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const [filterText, setFilterText] = useState('');
  const [sortState, setSortState] = useState<SortState>({
    columnId: null,
    direction: null,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(initialPageSize);
  const [hoveredRowIndex, setHoveredRowIndex] = useState<number | null>(null);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------
  const handleSort = useCallback((columnId: string) => {
    setSortState((prev) => {
      if (prev.columnId !== columnId) {
        return { columnId, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { columnId, direction: 'desc' };
      }
      return { columnId: null, direction: null };
    });
    setCurrentPage(1); // Reset to first page on sort
  }, []);

  const handleFilterChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFilterText(e.target.value);
    setCurrentPage(1); // Reset to first page on filter
  }, []);

  const handlePageSizeChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSize = Number(e.target.value) as PageSizeOption;
    setPageSize(newSize);
    setCurrentPage(1); // Reset to first page on page size change
  }, []);

  // ---------------------------------------------------------------------------
  // Computed Data
  // ---------------------------------------------------------------------------

  // Step 1: Filter data
  const filteredData = useMemo(() => {
    if (!filterText.trim()) return data;

    const searchableColumns = columns.filter((col) => col.searchable !== false);

    return data.filter((row) =>
      searchableColumns.some((col) => valueMatchesSearch(col.accessor(row), filterText))
    );
  }, [data, columns, filterText]);

  // Step 2: Sort data
  const sortedData = useMemo(() => {
    if (!sortState.columnId || !sortState.direction) return filteredData;

    const column = columns.find((col) => col.id === sortState.columnId);
    if (!column) return filteredData;

    return [...filteredData].sort((a, b) =>
      compareValues(column.accessor(a), column.accessor(b), sortState.direction)
    );
  }, [filteredData, columns, sortState]);

  // Step 3: Paginate data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Pagination calculations
  const totalPages = Math.ceil(sortedData.length / pageSize);
  const startItem = sortedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, sortedData.length);

  // Generate page numbers to display
  const pageNumbers = useMemo(() => {
    const pages: (number | 'ellipsis')[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('ellipsis');

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) pages.push(i);

      if (currentPage < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }

    return pages;
  }, [totalPages, currentPage]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div style={styles.container} className={className}>
      {/* Controls */}
      <div style={styles.controls}>
        {showFilter && (
          <input
            type="text"
            value={filterText}
            onChange={handleFilterChange}
            placeholder={filterPlaceholder}
            style={styles.filterInput}
            aria-label="Filter table"
          />
        )}
        {showPagination && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor="page-size">Rows per page:</label>
            <select
              id="page-size"
              value={pageSize}
              onChange={handlePageSizeChange}
              style={styles.pageSizeSelect}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      <div style={styles.tableWrapper}>
        <table style={styles.table} role="grid">
          <thead>
            <tr>
              {columns.map((column) => {
                const isSortable = column.sortable !== false;
                const isActive = sortState.columnId === column.id;

                return (
                  <th
                    key={column.id}
                    style={{
                      ...styles.th,
                      ...(isSortable ? styles.thSortable : {}),
                      width: column.width,
                    }}
                    onClick={isSortable ? () => handleSort(column.id) : undefined}
                    aria-sort={
                      isActive
                        ? sortState.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    <div style={styles.thContent}>
                      <span>{column.header}</span>
                      {isSortable && (
                        <SortIndicator
                          direction={sortState.direction}
                          isActive={isActive}
                        />
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={styles.emptyRow}>
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIndex) => {
                const actualIndex = (currentPage - 1) * pageSize + rowIndex;
                const isHovered = hoveredRowIndex === rowIndex;

                return (
                  <tr
                    key={getRowKey(row, actualIndex)}
                    style={isHovered ? styles.trHover : undefined}
                    onMouseEnter={() => setHoveredRowIndex(rowIndex)}
                    onMouseLeave={() => setHoveredRowIndex(null)}
                    onClick={onRowClick ? () => onRowClick(row, actualIndex) : undefined}
                  >
                    {columns.map((column) => {
                      const value = column.accessor(row);
                      const displayValue = column.render
                        ? column.render(value, row)
                        : String(value ?? '');

                      return (
                        <td key={column.id} style={styles.td}>
                          {displayValue}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {showPagination && totalPages > 0 && (
        <div style={styles.pagination}>
          <span style={styles.paginationInfo}>
            Showing {startItem} to {endItem} of {sortedData.length} entries
            {filterText && ` (filtered from ${data.length} total)`}
          </span>
          <div style={styles.paginationButtons}>
            <button
              style={{
                ...styles.paginationButton,
                ...(currentPage === 1 ? styles.paginationButtonDisabled : {}),
              }}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
            >
              ← Prev
            </button>
            {pageNumbers.map((page, index) =>
              page === 'ellipsis' ? (
                <span key={`ellipsis-${index}`} style={{ padding: '8px 4px' }}>
                  ...
                </span>
              ) : (
                <button
                  key={page}
                  style={{
                    ...styles.paginationButton,
                    ...(currentPage === page ? styles.paginationButtonActive : {}),
                  }}
                  onClick={() => setCurrentPage(page)}
                  aria-label={`Page ${page}`}
                  aria-current={currentPage === page ? 'page' : undefined}
                >
                  {page}
                </button>
              )
            )}
            <button
              style={{
                ...styles.paginationButton,
                ...(currentPage === totalPages ? styles.paginationButtonDisabled : {}),
              }}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Default export for convenience
export default DataTable;

import React, { useState, useMemo } from 'react';

// ============================================================================
// Type Definitions
// ============================================================================

interface ColumnDefinition<T> {
  key: keyof T;
  header: string;
  sortable?: boolean;
  render?: (value: T[keyof T], row: T) => React.ReactNode;
}

interface DataTableProps<T extends Record<string, unknown>> {
  data: T[];
  columns: ColumnDefinition<T>[];
  defaultPageSize?: number;
  pageSizeOptions?: number[];
}

type SortDirection = 'asc' | 'desc' | null;

interface SortConfig<T> {
  key: keyof T | null;
  direction: SortDirection;
}

// ============================================================================
// DataTable Component
// ============================================================================

function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  defaultPageSize = 10,
  pageSizeOptions = [5, 10, 25],
}: DataTableProps<T>) {
  const [filterText, setFilterText] = useState('');
  const [sortConfig, setSortConfig] = useState<SortConfig<T>>({ key: null, direction: null });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  // Filter data based on search text
  const filteredData = useMemo(() => {
    if (!filterText.trim()) return data;
    
    const searchTerm = filterText.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        const value = row[col.key];
        if (value == null) return false;
        return String(value).toLowerCase().includes(searchTerm);
      })
    );
  }, [data, columns, filterText]);

  // Sort filtered data
  const sortedData = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key!];
      const bValue = b[sortConfig.key!];

      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return sortConfig.direction === 'asc' ? -1 : 1;
      if (bValue == null) return sortConfig.direction === 'asc' ? 1 : -1;

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aStr = String(aValue).toLowerCase();
      const bStr = String(bValue).toLowerCase();
      
      if (sortConfig.direction === 'asc') {
        return aStr.localeCompare(bStr);
      }
      return bStr.localeCompare(aStr);
    });
  }, [filteredData, sortConfig]);

  // Paginate sorted data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const totalPages = Math.ceil(sortedData.length / pageSize);

  // Handle sort toggle
  const handleSort = (key: keyof T) => {
    setSortConfig((prev) => {
      if (prev.key !== key) {
        return { key, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      return { key: null, direction: null };
    });
  };

  // Handle page size change
  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  // Handle filter change
  const handleFilterChange = (text: string) => {
    setFilterText(text);
    setCurrentPage(1);
  };

  // Get sort indicator
  const getSortIndicator = (key: keyof T) => {
    if (sortConfig.key !== key) return '↕';
    if (sortConfig.direction === 'asc') return '↑';
    if (sortConfig.direction === 'desc') return '↓';
    return '↕';
  };

  return (
    <div className="w-full">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
        <div className="flex items-center gap-2">
          <label htmlFor="filter" className="text-sm font-medium text-gray-700">
            Search:
          </label>
          <input
            id="filter"
            type="text"
            value={filterText}
            onChange={(e) => handleFilterChange(e.target.value)}
            placeholder="Filter all columns..."
            className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="pageSize" className="text-sm font-medium text-gray-700">
            Show:
          </label>
          <select
            id="pageSize"
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-gray-200 rounded-lg shadow-sm">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                    col.sortable !== false ? 'cursor-pointer hover:bg-gray-100 select-none' : ''
                  }`}
                  onClick={() => col.sortable !== false && handleSort(col.key)}
                >
                  <div className="flex items-center gap-2">
                    <span>{col.header}</span>
                    {col.sortable !== false && (
                      <span className="text-gray-400">{getSortIndicator(col.key)}</span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-6 py-8 text-center text-gray-500 text-sm"
                >
                  No data found
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-gray-50">
                  {columns.map((col) => (
                    <td
                      key={String(col.key)}
                      className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                    >
                      {col.render ? col.render(row[col.key], row) : String(row[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-4">
        <div className="text-sm text-gray-700">
          Showing {sortedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
          {Math.min(currentPage * pageSize, sortedData.length)} of {sortedData.length} entries
          {filterText && ` (filtered from ${data.length} total)`}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(1)}
            disabled={currentPage === 1}
            className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Prev
          </button>
          <span className="px-3 py-1 text-sm">
            Page {currentPage} of {totalPages || 1}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            onClick={() => setCurrentPage(totalPages)}
            disabled={currentPage >= totalPages}
            className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Sample Data & Demo
// ============================================================================

interface Employee {
  id: number;
  name: string;
  email: string;
  department: string;
  salary: number;
  startDate: string;
  status: 'Active' | 'On Leave' | 'Terminated';
}

const sampleEmployees: Employee[] = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com', department: 'Engineering', salary: 95000, startDate: '2021-03-15', status: 'Active' },
  { id: 2, name: 'Bob Smith', email: 'bob@example.com', department: 'Marketing', salary: 72000, startDate: '2020-07-22', status: 'Active' },
  { id: 3, name: 'Carol Williams', email: 'carol@example.com', department: 'Engineering', salary: 105000, startDate: '2019-01-10', status: 'Active' },
  { id: 4, name: 'David Brown', email: 'david@example.com', department: 'Sales', salary: 68000, startDate: '2022-05-01', status: 'On Leave' },
  { id: 5, name: 'Eva Martinez', email: 'eva@example.com', department: 'HR', salary: 62000, startDate: '2021-09-30', status: 'Active' },
  { id: 6, name: 'Frank Lee', email: 'frank@example.com', department: 'Engineering', salary: 88000, startDate: '2020-11-18', status: 'Active' },
  { id: 7, name: 'Grace Chen', email: 'grace@example.com', department: 'Finance', salary: 78000, startDate: '2018-04-05', status: 'Active' },
  { id: 8, name: 'Henry Wilson', email: 'henry@example.com', department: 'Marketing', salary: 65000, startDate: '2023-01-15', status: 'Active' },
  { id: 9, name: 'Ivy Taylor', email: 'ivy@example.com', department: 'Sales', salary: 71000, startDate: '2021-06-20', status: 'Terminated' },
  { id: 10, name: 'Jack Anderson', email: 'jack@example.com', department: 'Engineering', salary: 92000, startDate: '2020-02-28', status: 'Active' },
  { id: 11, name: 'Karen Thomas', email: 'karen@example.com', department: 'HR', salary: 58000, startDate: '2022-08-10', status: 'Active' },
  { id: 12, name: 'Leo Garcia', email: 'leo@example.com', department: 'Finance', salary: 82000, startDate: '2019-12-01', status: 'On Leave' },
  { id: 13, name: 'Mia Robinson', email: 'mia@example.com', department: 'Engineering', salary: 97000, startDate: '2021-04-25', status: 'Active' },
  { id: 14, name: 'Nathan Clark', email: 'nathan@example.com', department: 'Sales', salary: 74000, startDate: '2020-09-12', status: 'Active' },
  { id: 15, name: 'Olivia Lewis', email: 'olivia@example.com', department: 'Marketing', salary: 69000, startDate: '2022-03-08', status: 'Active' },
];

const employeeColumns: ColumnDefinition<Employee>[] = [
  { key: 'id', header: 'ID' },
  { key: 'name', header: 'Name' },
  { key: 'email', header: 'Email' },
  { key: 'department', header: 'Department' },
  {
    key: 'salary',
    header: 'Salary',
    render: (value) => `$${(value as number).toLocaleString()}`,
  },
  { key: 'startDate', header: 'Start Date' },
  {
    key: 'status',
    header: 'Status',
    render: (value) => {
      const statusColors: Record<string, string> = {
        Active: 'bg-green-100 text-green-800',
        'On Leave': 'bg-yellow-100 text-yellow-800',
        Terminated: 'bg-red-100 text-red-800',
      };
      return (
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[value as string] || 'bg-gray-100 text-gray-800'}`}
        >
          {value as string}
        </span>
      );
    },
  },
];

// ============================================================================
// Demo App Component
// ============================================================================

export default function App() {
  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">DataTable Component Demo</h1>
        <p className="text-gray-600 mb-8">
          A generic, sortable, filterable, and paginated data table built with React, TypeScript, and Tailwind CSS.
        </p>
        
        <div className="bg-white rounded-xl shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Employee Directory</h2>
          <DataTable<Employee>
            data={sampleEmployees}
            columns={employeeColumns}
            defaultPageSize={5}
            pageSizeOptions={[5, 10, 25]}
          />
        </div>

        <div className="mt-8 bg-white rounded-xl shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Features</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-gray-600">
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Click column headers to sort (asc → desc → none)
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Search filters across all columns
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Configurable page sizes (5, 10, 25)
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Generic TypeScript component
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Custom cell renderers
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span> Responsive design
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// Also export the DataTable component and types for reuse
export { DataTable };
export type { ColumnDefinition, DataTableProps };

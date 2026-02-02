import React, { useState } from 'react';
import { DataTable, ColumnDefinition } from './DataTable';

// ============================================================================
// Sample Data Types
// ============================================================================

interface Employee {
  id: number;
  name: string;
  email: string;
  department: string;
  salary: number;
  startDate: Date;
  status: 'active' | 'inactive' | 'on-leave';
}

// ============================================================================
// Sample Data
// ============================================================================

const sampleEmployees: Employee[] = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com', department: 'Engineering', salary: 95000, startDate: new Date('2020-03-15'), status: 'active' },
  { id: 2, name: 'Bob Smith', email: 'bob@example.com', department: 'Marketing', salary: 72000, startDate: new Date('2019-07-22'), status: 'active' },
  { id: 3, name: 'Carol Williams', email: 'carol@example.com', department: 'Engineering', salary: 105000, startDate: new Date('2018-01-10'), status: 'active' },
  { id: 4, name: 'David Brown', email: 'david@example.com', department: 'Sales', salary: 68000, startDate: new Date('2021-05-03'), status: 'on-leave' },
  { id: 5, name: 'Eva Martinez', email: 'eva@example.com', department: 'HR', salary: 62000, startDate: new Date('2020-11-18'), status: 'active' },
  { id: 6, name: 'Frank Lee', email: 'frank@example.com', department: 'Engineering', salary: 88000, startDate: new Date('2019-09-05'), status: 'inactive' },
  { id: 7, name: 'Grace Chen', email: 'grace@example.com', department: 'Finance', salary: 78000, startDate: new Date('2021-02-28'), status: 'active' },
  { id: 8, name: 'Henry Wilson', email: 'henry@example.com', department: 'Sales', salary: 71000, startDate: new Date('2020-06-12'), status: 'active' },
  { id: 9, name: 'Ivy Taylor', email: 'ivy@example.com', department: 'Marketing', salary: 65000, startDate: new Date('2022-01-05'), status: 'active' },
  { id: 10, name: 'Jack Anderson', email: 'jack@example.com', department: 'Engineering', salary: 112000, startDate: new Date('2017-04-20'), status: 'active' },
  { id: 11, name: 'Karen Davis', email: 'karen@example.com', department: 'Finance', salary: 82000, startDate: new Date('2019-12-01'), status: 'active' },
  { id: 12, name: 'Leo Garcia', email: 'leo@example.com', department: 'HR', salary: 58000, startDate: new Date('2021-08-15'), status: 'on-leave' },
  { id: 13, name: 'Mia Thomas', email: 'mia@example.com', department: 'Sales', salary: 74000, startDate: new Date('2020-02-10'), status: 'active' },
  { id: 14, name: 'Noah Jackson', email: 'noah@example.com', department: 'Engineering', salary: 98000, startDate: new Date('2018-06-25'), status: 'active' },
  { id: 15, name: 'Olivia White', email: 'olivia@example.com', department: 'Marketing', salary: 69000, startDate: new Date('2021-10-08'), status: 'inactive' },
  { id: 16, name: 'Peter Harris', email: 'peter@example.com', department: 'Finance', salary: 85000, startDate: new Date('2019-03-18'), status: 'active' },
  { id: 17, name: 'Quinn Martin', email: 'quinn@example.com', department: 'Engineering', salary: 91000, startDate: new Date('2020-07-30'), status: 'active' },
  { id: 18, name: 'Rachel Thompson', email: 'rachel@example.com', department: 'HR', salary: 64000, startDate: new Date('2022-04-12'), status: 'active' },
  { id: 19, name: 'Sam Robinson', email: 'sam@example.com', department: 'Sales', salary: 76000, startDate: new Date('2019-11-22'), status: 'active' },
  { id: 20, name: 'Tina Clark', email: 'tina@example.com', department: 'Engineering', salary: 102000, startDate: new Date('2018-09-14'), status: 'active' },
];

// ============================================================================
// Helper Functions
// ============================================================================

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

// ============================================================================
// Status Badge Component
// ============================================================================

interface StatusBadgeProps {
  status: Employee['status'];
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const colors: Record<Employee['status'], { bg: string; text: string }> = {
    active: { bg: '#dcfce7', text: '#166534' },
    inactive: { bg: '#fee2e2', text: '#991b1b' },
    'on-leave': { bg: '#fef3c7', text: '#92400e' },
  };

  const { bg, text } = colors[status];

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '4px 8px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: 500,
        backgroundColor: bg,
        color: text,
        textTransform: 'capitalize',
      }}
    >
      {status.replace('-', ' ')}
    </span>
  );
};

// ============================================================================
// App Component
// ============================================================================

export default function App() {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  // Define columns with type safety
  const columns: ColumnDefinition<Employee>[] = [
    {
      id: 'id',
      header: 'ID',
      accessor: (row) => row.id,
      width: '60px',
    },
    {
      id: 'name',
      header: 'Name',
      accessor: (row) => row.name,
    },
    {
      id: 'email',
      header: 'Email',
      accessor: (row) => row.email,
    },
    {
      id: 'department',
      header: 'Department',
      accessor: (row) => row.department,
    },
    {
      id: 'salary',
      header: 'Salary',
      accessor: (row) => row.salary,
      render: (value) => formatCurrency(value as number),
    },
    {
      id: 'startDate',
      header: 'Start Date',
      accessor: (row) => row.startDate,
      render: (value) => formatDate(value as Date),
    },
    {
      id: 'status',
      header: 'Status',
      accessor: (row) => row.status,
      render: (value) => <StatusBadge status={value as Employee['status']} />,
    },
  ];

  const handleRowClick = (employee: Employee) => {
    setSelectedEmployee(employee);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '8px', fontSize: '24px', fontWeight: 600 }}>
        Employee Directory
      </h1>
      <p style={{ marginBottom: '24px', color: '#6b7280' }}>
        A demo of the generic DataTable component with sorting, filtering, and pagination.
      </p>

      <DataTable
        data={sampleEmployees}
        columns={columns}
        getRowKey={(row) => row.id}
        initialPageSize={10}
        filterPlaceholder="Search employees..."
        onRowClick={handleRowClick}
        emptyMessage="No employees found matching your search."
      />

      {selectedEmployee && (
        <div
          style={{
            marginTop: '24px',
            padding: '16px',
            backgroundColor: '#f0f9ff',
            borderRadius: '8px',
            border: '1px solid #bae6fd',
          }}
        >
          <strong>Selected Employee:</strong> {selectedEmployee.name} ({selectedEmployee.email})
        </div>
      )}
    </div>
  );
}

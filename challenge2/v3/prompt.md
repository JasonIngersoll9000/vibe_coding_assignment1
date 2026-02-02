Based on the results of v2, I will try to make the code more readable and less complex. it seemed like the simpler prompt actually gave better results. 


here is my v3 version:


Create a React data table component with TypeScript that I can run immediately.

Requirements:
- Sortable columns (click to toggle asc/desc)
- Filter by text input (search all columns)
- Pagination with page size options (5, 10, 25)
- Generic component that works with any data shape
- Include sample data to demo

Output a single working file that I can paste into a React + TypeScript project. Use Tailwind CSS for styling. Include TypeScript interfaces for the props and column definitions.

here was the output:

Here's your complete DataTable component. Drop it into any React + TypeScript + Tailwind project and it'll work immediately.

**Key features:**
- **Generic typing** — `DataTable<T>` works with any data shape
- **Sortable columns** — Click headers to cycle through asc → desc → unsorted
- **Global filter** — Searches across all columns simultaneously
- **Pagination** — First/Prev/Next/Last with configurable page sizes
- **Custom renderers** — The `render` prop on columns lets you format cells (see the salary and status badge examples)

**Usage pattern:**
```tsx
<DataTable<YourType>
  data={yourData}
  columns={[
    { key: 'fieldName', header: 'Display Name' },
    { key: 'price', header: 'Price', render: (v) => `$${v}` },
  ]}
  defaultPageSize={10}
/>
```


to view the file see @DataTable(1).tsx
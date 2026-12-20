import type { ReactNode } from 'react'

export interface Column<T> { header: string; cell: (row: T) => ReactNode }

export function DataTable<T>({ caption, columns, rows, rowKey }: { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-line">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-raised"><tr>{columns.map((c) => <th key={c.header} scope="col" className="px-4 py-3 font-semibold">{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-6 text-muted">Nothing to show.</td></tr>}
          {rows.map((r) => <tr key={rowKey(r)} className="border-t border-line">{columns.map((c) => <td key={c.header} className="px-4 py-3 align-top">{c.cell(r)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

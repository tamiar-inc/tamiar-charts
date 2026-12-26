import type { ReactElement } from 'react'
import type { TableData } from '../core/describe.ts'
import { DataTable } from './data-table.tsx'

/** In place of a plot that is not measured yet: what a page from a server says without scripts. */
export function PlotFallback({
  summary,
  label,
  table,
}: {
  summary?: string
  label: string
  table: () => TableData
}): ReactElement {
  return (
    <>
      {summary && <p className="tc-hidden">{summary}</p>}
      <noscript>
        <DataTable data={table} label={label} />
      </noscript>
    </>
  )
}

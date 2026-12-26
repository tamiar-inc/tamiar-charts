import type { ReactElement } from 'react'
import type { TableData } from '../core/describe.ts'

/** The data of a chart as text; the first column names the row. */
export function DataTable({
  data,
  label,
}: {
  /** Only called when the table is shown, which a server does and a browser rarely. */
  data: () => TableData
  label: string
}): ReactElement {
  const { columns, rows } = data()
  return (
    // Scrolls by keyboard too.
    <div className="tc-table" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {columns.map((name, index) => (
              <th key={index} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells], index) => (
            <tr key={index}>
              <th scope="row">{name}</th>
              {cells.map((cell, column) => (
                <td key={column}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

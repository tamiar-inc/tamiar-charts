import type { ReactElement } from 'react'
import type { TableData } from '../core/describe.ts'

/** The data of a chart as text; the first column names the row. */
export function DataTable({
  data,
  label,
  fits = false,
}: {
  /** Only called when the table is shown, which a server does and a browser rarely. */
  data: () => TableData
  label: string
  /** As high as its rows, up to a limit, instead of filling its place. */
  fits?: boolean
}): ReactElement {
  const { columns, rows, texts = [] } = data()
  const align = (index: number) => (index > 0 && texts[index] ? 'tc-text' : undefined)
  return (
    // Scrolls by keyboard too.
    <div
      className={fits ? 'tc-table tc-table-fits' : 'tc-table'}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {columns.map((name, index) => (
              <th key={index} scope="col" className={align(index)}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells], index) => (
            <tr key={index}>
              <th scope="row" title={name}>
                {name}
              </th>
              {cells.map((cell, column) => (
                <td key={column} className={align(column + 1)} title={align(column + 1) && cell}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

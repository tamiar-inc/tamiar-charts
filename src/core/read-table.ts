import type { XFormat } from './format.ts'
import { createReader, type FrameOptions, type Props, type Read, show } from './read.ts'

export type CellValue = string | number | null

export type TableOptions = {
  frame: FrameOptions
  columns: { label: string; format?: XFormat }[]
  rows: CellValue[][]
}

export function readTable(props: Props, loading = false): Read<TableOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read
  const shared = read.format('format')
  const columns = read.items(props.columns, 'columns', '{label}').map(({ item, path }) => {
    const { label } = item
    if (typeof label !== 'string') {
      const how = label == null ? reportMissing : report
      how(`${path}.label`, `${path}.label is ${show(label)}`, 'Give the name of the column.')
    }
    const format = read.xFormatOf(item.format, `${path}.format`) ?? shared
    return { label: typeof label === 'string' ? label : '', ...(format && { format }) }
  })
  const rows = read.list(props.rows, 'rows', 'rows, each an array of cells').map((row, order) =>
    read.list(row, `rows[${order}]`, 'cells').map((cell, index): CellValue => {
      if (cell === null || typeof cell === 'string' || Number.isFinite(cell)) {
        return cell as CellValue
      }
      const path = `rows[${order}][${index}]`
      report(path, `${path} is ${show(cell)}`, 'Use a string, a number, or null for no data.')
      return null
    }),
  )
  rows.forEach((row, order) => {
    if (row.length <= columns.length) return
    reportMissing(
      `rows[${order}]`,
      `rows[${order}] has ${row.length} cells, but there are ${columns.length} columns`,
      'Give one cell per column.',
    )
  })
  return { options: { frame: read.frame(), columns, rows }, issues: read.issues }
}

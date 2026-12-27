import type { TableData } from '../core/describe.ts'
import { createXFormatter } from '../core/format.ts'
import { type HostProps, specOf } from '../core/host-props.ts'
import type { Props } from '../core/read.ts'
import { readTable, type TableOptions } from '../core/read-table.ts'
import type { TableSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { dataTable } from '../view/data-table.ts'
import { createFrame } from '../view/frame.ts'
import { createUnchanged, memo } from '../view/memo.ts'

export type TableChartProps = Omit<TableSpec, 'type'> & HostProps

/** The least total height, also without data, so that no table shrinks. */
const HEIGHT = 108

function printTable({ columns, rows }: TableOptions, locale: string): TableData {
  const printed = columns.map(({ format }, index) => {
    const known = rows.flatMap((row) => row[index] ?? [])
    const print = createXFormatter(known, format, locale)
    return {
      isText: !known.some((cell) => typeof cell === 'number'),
      cells: rows.map((row) => {
        const cell = row[index]
        // What has not arrived yet is not known to be missing.
        return cell === undefined ? '' : cell === null ? '–' : print(cell)
      }),
    }
  })
  return {
    columns: columns.map(({ label }) => label),
    rows: rows.map((_, order) => printed.map(({ cells }) => cells[order]!)),
    texts: printed.map(({ isText }) => isText),
  }
}

export const TableChart: ChartComponent<TableChartProps> = {
  type: 'table',
  height: HEIGHT,
  create(host) {
    const frame = createFrame(host)
    const unchanged = createUnchanged<Props>()
    const read = memo((spec: Props, loading: boolean, locale: string) => {
      const { options, issues } = readTable(spec, loading)
      return { options, issues, data: printTable(options, locale) }
    })
    const tableOf = memo(dataTable)
    return {
      render(props, { locale, text }) {
        const loading = props.loading === true
        const { options, issues, data } = read(unchanged(specOf(props)), loading, locale)
        const { title, height } = options.frame
        return frame({
          options: options.frame,
          type: text.types.table,
          text,
          loading,
          problem: issues.length > 0 ? { message: text.error, fixes: issues } : null,
          empty: options.rows.length === 0 || options.columns.length === 0,
          defaultHeight: HEIGHT,
          table: null,
          className: props.className,
          content: tableOf(data, title ?? text.types.table, height === undefined),
        })
      },
    }
  },
}

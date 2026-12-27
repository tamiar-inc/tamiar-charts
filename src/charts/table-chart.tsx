import { type ReactElement, useMemo } from 'react'
import type { TableData } from '../core/describe.ts'
import { createXFormatter } from '../core/format.ts'
import { readTable, type TableOptions } from '../core/read-table.ts'
import { DataTable } from '../parts/data-table.tsx'
import { type ChartExtras, Frame } from '../parts/frame.tsx'
import { Guard } from '../parts/guard.tsx'
import { useChartConfig } from '../parts/provider.tsx'
import { useSpec } from '../parts/use-spec.ts'
import type { TableSpec } from '../schema/specs.ts'
import type { Context } from './plotted-chart.tsx'

export type TableChartProps = Omit<TableSpec, 'type'> & ChartExtras

/** The least total height, also without data, so that no table shrinks. */
const HEIGHT = 108

export function TableChart(props: TableChartProps): ReactElement {
  const config = useChartConfig(props.locale)
  return (
    <Guard type="table" props={props} text={config.text} defaultHeight={HEIGHT}>
      <TableBody props={props} {...config} />
    </Guard>
  )
}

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

function TableBody({
  props,
  locale,
  text,
}: { props: ChartExtras } & Omit<Context, 'loading'>): ReactElement {
  const loading = props.loading === true
  const spec = useSpec(props)
  const { options, issues, data } = useMemo(() => {
    const { options, issues } = readTable(spec, loading)
    return { options, issues, data: printTable(options, locale) }
  }, [spec, locale, loading])
  return (
    <Frame
      options={options.frame}
      type={text.types.table}
      text={text}
      loading={loading}
      problem={issues.length > 0 ? { message: text.error, fixes: issues } : null}
      empty={options.rows.length === 0 || options.columns.length === 0}
      defaultHeight={HEIGHT}
      table={null}
      actions={props.actions}
      className={props.className}
    >
      <DataTable
        data={() => data}
        label={options.frame.title ?? text.types.table}
        fits={options.frame.height === undefined}
      />
    </Frame>
  )
}

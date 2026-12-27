import type { ReactElement } from 'react'
import {
  createFormatter,
  createLabelFormatter,
  createXFormatter,
  type Formatter,
} from '../core/format.ts'
import { type MatrixOptions, readMatrix } from '../core/read-matrix.ts'
import { createShades, type Shades } from '../core/shades.ts'
import { xTicks } from '../core/ticks.ts'
import { resolveX, type XValue } from '../core/x.ts'
import type { HeatmapSpec } from '../schema/specs.ts'
import { cellsHeight, drawCells } from './cells.tsx'
import { type ChartModel, type Kind, PlottedChart, type SelectExtras } from './plotted-chart.tsx'

export type CellSelection = { x: XValue; y: XValue; value: number | null }
export type CellExtras = SelectExtras<CellSelection>
export type HeatmapChartProps = Omit<HeatmapSpec, 'type'> & CellExtras

type HeatmapModel = ChartModel<CellSelection> & {
  options: MatrixOptions
  format: Formatter
  formatX: (x: XValue) => string
  shades: Shades
}

export const heatmap: Kind<HeatmapModel, CellSelection> = {
  type: 'heatmap',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readMatrix(spec, loading)
    const { x, y, values } = options
    const format = createFormatter(options.format, locale)
    const formatX = createXFormatter(x, options.xFormat, locale)
    const formatY = createXFormatter(y, undefined, locale)
    const known = values
      .slice(0, y.length)
      .flatMap((row, order) =>
        row
          .slice(0, x.length)
          .flatMap((value, index) => (value === null ? [] : [{ value, index, order }])),
      )
    const shades = createShades(
      known.map(({ value }) => value),
      format,
    )
    const at = (index: number, order: number) => values[order]?.[index] ?? null
    const place = (index: number, order: number) => `${formatY(y[order]!)}, ${formatX(x[index]!)}`
    const extreme = (name: string, isMore: (a: number, b: number) => boolean) => {
      const found = known.reduce((best, item) => (isMore(item.value, best.value) ? item : best))
      return `${name} ${format.full(found.value)}: ${place(found.index, found.order)}`
    }
    const short = loading ? [] : values.filter((row) => row.length !== x.length)
    const model: HeatmapModel = {
      options,
      format,
      formatX,
      shades,
      frame: options.frame,
      empty: known.length === 0 && !(loading && x.length > 0 && y.length > 0),
      height: cellsHeight(y.length),
      legend: [],
      scale: options.legend === false ? undefined : shades,
      showLegend: undefined,
      notes: short.map((row) => {
        const order = values.indexOf(row)
        return text.partial(formatY(y[order] ?? order + 1), row.length, x.length)
      }),
      summary:
        known.length === 0
          ? ''
          : [extreme(text.high, (a, b) => a > b), extreme(text.low, (a, b) => a < b)].join('. '),
      table: () => ({
        columns: [options.yLabel ?? '', ...x.map(formatX)],
        rows: y.map((name, order) => [
          formatY(name),
          ...x.map((_, index) => {
            const value = at(index, order)
            return value === null ? '–' : format.full(value)
          }),
        ]),
      }),
      describe({ index, series }) {
        if (index >= x.length || series >= y.length) return null
        const value = at(index, series)
        return {
          title: place(index, series),
          rows: [{ name: text.value, value: value === null ? text.noData : format.full(value) }],
        }
      },
      select: ({ index, series }) => ({ x: x[index]!, y: y[series]!, value: at(index, series) }),
    }
    return { model, issues }
  },

  layout({ options, format, formatX, shades }, size, measure, { locale }) {
    const { x, y, values, xLabel, yLabel } = options
    const resolved = resolveX('heatmap', x, options.xFormat)
    // Columns stay as given, so only dates in order can be labeled by their periods.
    const isAscending = resolved.at.every(
      (at, index) => index === 0 || at > resolved.at[index - 1]!,
    )
    return drawCells(
      {
        rows: y.map(createLabelFormatter(y, locale)),
        columns: x.length,
        cells: y.map((_, order) =>
          x.map((_, index) => {
            const value = values[order]?.[index] ?? null
            return value === null ? null : { style: shades.of(value), label: format.short(value) }
          }),
        ),
        xLabel,
        yLabel,
        ticks: (along, slot, length) =>
          xTicks({
            x,
            resolved: isAscending ? resolved : { ...resolved, kind: 'category' },
            formatX,
            along,
            slot,
            length,
            locale,
            measure,
          }),
      },
      size,
      measure,
    )
  },
}

export const HeatmapChart = (props: HeatmapChartProps): ReactElement => (
  <PlottedChart kind={heatmap} props={props} />
)

import type { AxesLayout } from '../core/axes.ts'
import { moveMark } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import type { Mark, Style } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import { LABEL_GAP, LINE_HEIGHT } from '../core/references.ts'
import { numberTicks, type Tick } from '../core/ticks.ts'
import type { Drawing } from './plotted-chart.tsx'

/** What a cell shows; null where there is nothing. */
export type Cell = { style: Style; dashed?: boolean; label: string } | null

/** The names of the rows may take this share of the width. */
export const MAX_NAME = 0.34

const ROW = 26
const TOP = 4
/** Room under the cells for the names of the columns. */
const BOTTOM = 24

/** Total height with a title and legend, for that many rows. */
export const cellsHeight = (rows: number): number => Math.max(200, rows * ROW + 100)

/** Cells in rows and columns, named at the left and below. */
export function drawCells(
  {
    rows,
    columns,
    cells,
    xLabel = '',
    yLabel = '',
    ticks,
  }: {
    /** Names of the rows. */
    rows: string[]
    /** Number of columns. */
    columns: number
    cells: Cell[][]
    xLabel: string | undefined
    yLabel: string | undefined
    /** Names of the columns along their middles. */
    ticks: (along: number[], slot: number, length: number) => Tick[]
  },
  { width, height }: { width: number; height: number },
  measure: Measure,
): Drawing {
  const names = rows.map((name) => truncate(name, width * MAX_NAME, measure))
  const left = Math.max(0, ...names.map(measure)) + LABEL_GAP
  const top = TOP + (yLabel ? LINE_HEIGHT + 4 : 0)
  const bottom = BOTTOM + (xLabel ? LINE_HEIGHT : 0)
  const plot: Rect = {
    x: left,
    y: top,
    width: Math.max(1, width - left),
    height: Math.max(1, height - top - bottom),
  }
  const slot = plot.width / Math.max(1, columns)
  const row = plot.height / Math.max(1, rows.length)
  const along = Array.from({ length: columns }, (_, index) => (index + 0.5) * slot)
  const boxAt = (index: number, order: number): Rect => ({
    x: plot.x + index * slot,
    y: plot.y + order * row,
    // A hairline between neighbors, where there is something to spare.
    width: slot - (slot > 3 ? 1 : 0),
    height: row - (row > 3 ? 1 : 0),
  })

  const marks = cells.flatMap((line, order) =>
    line.flatMap((cell, index): Mark[] => {
      if (!cell) return []
      const { style, dashed } = cell
      const box = boxAt(index, order)
      const inner = { x: box.x + 1, y: box.y + 1, width: box.width - 2, height: box.height - 2 }
      return [
        { kind: 'box', ...box, sharp: true, ...style },
        ...(dashed && inner.width > 4
          ? [{ kind: 'box' as const, ...inner, stroke: style.fill!, dash: [3, 3] }]
          : []),
      ]
    }),
  )
  const widest = Math.max(0, ...cells.flat().map((cell) => (cell ? measure(cell.label) : 0)))
  const labels: DataLabelMark[] =
    widest + 4 > slot || row < LINE_HEIGHT
      ? []
      : cells.flatMap((line, order) =>
          line.flatMap((cell, index) => {
            const y = plot.y + (order + 0.5) * row + 4
            return cell
              ? [{ x: plot.x + along[index]!, y, anchor: 'middle' as const, label: cell.label }]
              : []
          }),
        )

  const shift =
    (by: number) =>
    (tick: Tick): Tick => ({ ...tick, at: tick.at + by, center: tick.center + by })
  const axes: Pick<AxesLayout, 'plot' | 'horizontal' | 'valueTicks' | 'topLabel' | 'bottomLabel'> =
    {
      plot,
      horizontal: false,
      valueTicks: numberTicks(
        rows.map((_, order) => (order + 0.5) * row),
        names,
        plot.height,
        () => LINE_HEIGHT - 8,
      ).map((tick, index, { length }) =>
        // Names keep to the middle of their rows also at the edges.
        shift(plot.y)(length === rows.length ? { ...tick, center: (index + 0.5) * row } : tick),
      ),
      topLabel: truncate(yLabel, width, measure),
      bottomLabel: truncate(xLabel, width, measure),
    }
  return {
    width,
    height,
    marks,
    labels,
    axes: { ...axes, xTicks: ticks(along, slot, plot.width).map(shift(plot.x)) },
    notes: [
      ...(axes.topLabel === yLabel ? [] : [`${yLabel}.`]),
      ...(axes.bottomLabel === xLabel ? [] : [`${xLabel}.`]),
    ],
    find(x, y) {
      const index = Math.floor((x - plot.x) / slot)
      const series = Math.floor((y - plot.y) / row)
      const isInside = index >= 0 && index < columns && series >= 0 && series < rows.length
      return isInside ? { index, series } : null
    },
    move: (active, key) =>
      moveMark(
        rows.map(() => columns),
        active,
        key,
      ),
    anchor({ index, series }) {
      const { x, y, width, height } = boxAt(index, series)
      return { x: x + width / 2, y: y + height / 2 }
    },
    highlight: ({ index, series }) => <rect className="tc-outline" {...boxAt(index, series)} />,
  }
}

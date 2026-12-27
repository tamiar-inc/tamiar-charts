import { max } from 'd3-array'
import { distanceTo, moveMark } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { colors, type Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import type { Drawing } from './plotted-chart.ts'

export type Row = {
  label: string
  /** Stands at the end of the row. */
  text: string
  value: number
  color: string
  /** A paler part of the bar, up to this value. */
  until?: number
}

const ROW = 44
const MIN_ROW = 34
const MAX_ROW = 84
const MAX_BAR = 32
/** Space for the text of a row over its bar. */
const TEXT = 18

/** Total height with a title, for that many rows. */
export const rowsHeight = (count: number): number => count * ROW + 64

/** A bar per row, each on a track as long as the whole. */
export function drawRows(
  rows: Row[],
  whole: number | null,
  { width, height }: { width: number; height: number },
  measure: Measure,
): Drawing {
  const row = Math.min(MAX_ROW, Math.max(MIN_ROW, height / rows.length))
  const bar = Math.min(MAX_BAR, row - TEXT - 6)
  const longest = whole ?? max(rows, ({ value }) => value) ?? 0
  const boxes = rows.map(({ value }, index): Rect => ({
    x: 0,
    y: index * row + TEXT,
    width: longest > 0 ? (value / longest) * width : 0,
    height: bar,
  }))

  const marks = rows.flatMap(({ color, label, until = 0 }, index): Mark[] => {
    const box = boxes[index]!
    const shape = { kind: 'box' as const, ...box, radii: [2, 2, 2, 2] }
    return [
      ...(whole === null ? [] : [{ ...shape, width, fill: colors.rule, opacity: 0.6 }]),
      ...(until > 0
        ? [{ ...shape, width: (until / longest) * width, fill: color, opacity: 0.3, series: label }]
        : []),
      { ...shape, fill: color, series: label },
    ]
  })
  const labels = rows.flatMap(({ label, text }, index): DataLabelMark[] => {
    const y = index * row + TEXT - 6
    return [
      { x: 0, y, anchor: 'start', label: truncate(label, width - measure(text) - 12, measure) },
      { x: width, y, anchor: 'end', label: text, quiet: true },
    ]
  })

  return {
    width,
    height: Math.max(height, rows.length * row),
    marks,
    labels,
    find(x, y) {
      const index = Math.min(rows.length - 1, Math.max(0, Math.floor(y / row)))
      const area = { x: 0, y: index * row, width, height: row }
      return distanceTo(area, x, y) < row ? { index, series: 0 } : null
    },
    move: (active, key) => moveMark([rows.length], active, key, true),
    anchor: ({ index }) => {
      const { width, y, height } = boxes[index]!
      return { x: width, y: y + height / 2 }
    },
    highlight: ({ index }) => [
      {
        kind: 'rect',
        class: 'tc-band',
        x: -6,
        y: index * row,
        width: width + 12,
        height: row,
        rx: 4,
      },
    ],
  }
}

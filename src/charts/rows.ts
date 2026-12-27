import { max } from 'd3-array'
import { distanceTo, moveMark } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { colors, type Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import type { Drawing } from './plotted-chart.ts'

export type Row = {
  label: string
  /** The value, and what else is said of it. */
  text: string[]
  value: number
  color: string
  /** A paler part of the bar, up to this value. */
  until?: number
}

/** Between the texts of one bar. */
export const SEPARATOR = ' · '
const ROW = 44
const MIN_ROW = 34
const MAX_ROW = 84
const MAX_BAR = 32
/** Space for the text of a row over its bar. */
const TEXT = 18

/** Total height with a title, for that many rows. */
export const rowsHeight = (count: number): number => count * ROW + 64

/** A bar on its track, given the box for a share of the whole. */
export function barMarks(
  { label, value, color, until = 0 }: Row,
  longest: number,
  hasTrack: boolean,
  boxOf: (share: number) => Rect,
): Mark[] {
  const part = (share: number) => ({ kind: 'box' as const, ...boxOf(share), radii: [2, 2, 2, 2] })
  return [
    ...(hasTrack ? [{ ...part(1), fill: colors.rule, opacity: 0.6 }] : []),
    ...(until > 0 ? [{ ...part(until / longest), fill: color, opacity: 0.3, series: label }] : []),
    { ...part(shareOf(value, longest)), fill: color, series: label },
  ]
}

export const shareOf = (value: number, longest: number): number =>
  longest > 0 ? value / longest : 0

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
  const boxOf = (index: number, share: number): Rect => ({
    x: 0,
    y: index * row + TEXT,
    width: share * width,
    height: bar,
  })
  const marks = rows.flatMap((own, index) =>
    barMarks(own, longest, whole !== null, (share) => boxOf(index, share)),
  )
  const labels = rows.flatMap((own, index): DataLabelMark[] => {
    const { label } = own
    const text = own.text.join(SEPARATOR)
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
      const { width, y, height } = boxOf(index, shareOf(rows[index]!.value, longest))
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

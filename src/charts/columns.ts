import { max } from 'd3-array'
import { ceilPixels, distanceTo, moveMark } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { type Measure, truncate } from '../core/measure.ts'
import type { Drawing } from './plotted-chart.ts'
import { barMarks, type Row, SEPARATOR, shareOf } from './rows.ts'

const GAP = 12
const MIN_COLUMN = 48
const MAX_BAR = 96
const MIN_BAR = 24
const LINE = 16

/** The same as rows, but side by side, each with its texts over its bar. */
export function drawColumns(
  rows: Row[],
  whole: number,
  size: { width: number; height: number },
  measure: Measure,
): Drawing {
  const widest = max(rows, ({ text }) => max(text, measure)) ?? 0
  const slot = Math.max(MIN_COLUMN, widest + GAP, (size.width + GAP) / rows.length)
  const column = slot - GAP
  const isOneLine = rows.every(({ text }) => measure(text.join(SEPARATOR)) <= column)
  const texts = rows.map(({ label, text }) => [
    truncate(label, column, measure),
    ...(isOneLine ? [text.join(SEPARATOR)] : text),
  ])
  const top = (max(texts, ({ length }) => length) ?? 0) * LINE + 4
  const width = Math.max(size.width, ceilPixels(rows.length * slot - GAP))
  const height = Math.max(size.height, top + MIN_BAR)
  const bar = Math.min(MAX_BAR, column)
  const boxOf = (index: number, share: number): Rect => ({
    x: index * slot,
    y: height - share * (height - top),
    width: bar,
    height: share * (height - top),
  })

  return {
    width,
    height,
    marks: rows.flatMap((row, index) => barMarks(row, whole, true, (share) => boxOf(index, share))),
    labels: texts.flatMap((lines, index) =>
      lines.map((label, line): DataLabelMark => ({
        x: index * slot,
        y: line * LINE + 11,
        anchor: 'start',
        label,
        quiet: line > 0,
      })),
    ),
    find(x, y) {
      const index = Math.min(rows.length - 1, Math.max(0, Math.floor((x + GAP / 2) / slot)))
      const area = { x: index * slot, y: 0, width: column, height }
      return distanceTo(area, x, y) < slot ? { index, series: 0 } : null
    },
    move: (active, key) => moveMark([rows.length], active, key),
    anchor: ({ index }) => {
      const { x, y, width, height } = boxOf(index, shareOf(rows[index]!.value, whole))
      return { x: x + width, y: y + height / 2 }
    },
    highlight: ({ index }) => [
      {
        kind: 'rect',
        class: 'tc-band',
        x: index * slot - GAP / 2,
        y: 0,
        width: slot,
        height,
        rx: 4,
      },
    ],
  }
}

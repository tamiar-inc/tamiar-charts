import { extent } from 'd3-array'
import type { ValueFormat, XFormat } from './format.ts'
import {
  checkReferences,
  createReader,
  type FrameOptions,
  type Props,
  type Read,
  type Reference,
} from './read.ts'
import type { XValue } from './x.ts'

export type Point = { x: number; y: number; size: number | null; label?: string }

export type PlaneOptions = {
  frame: FrameOptions
  format: ValueFormat
  xFormat?: XFormat
  xLabel?: string
  yLabel?: string
  references: Reference[]
}

export type PointsOptions = PlaneOptions & {
  series: { name: string; points: Point[] }[]
  sizeFormat: ValueFormat
  sizeLabel?: string
  legend?: boolean
  colors: Record<string, XValue>
}

export function readPoints(props: Props, loading = false): Read<PointsOptions> {
  const read = createReader(props, loading)
  const { items, report } = read
  const names = new Set<string>()
  const series = items(props.series, 'series', '{name, points}').map((found) => {
    const name = read.name(found, 'name', names, 'Give every series a name, as a string.')
    names.add(name)
    const path = `${found.path}.points`
    const points = items(found.item.points, path, '{x, y}').flatMap((point): Point[] => {
      const { item } = point
      const x = read.amount(point, 'x', 'Give a finite number, or leave the point out.')
      const y = read.amount(point, 'y', 'Give a finite number, or leave the point out.')
      const size =
        item.size == null
          ? null
          : read.amount(point, 'size', 'Give a number, 0 or more, or leave size out.', { min: 0 })
      const { label } = item
      if (label != null && typeof label !== 'string') {
        report(`${point.path}.label`, `${point.path}.label is not a text`, 'Use a string.')
      }
      if (x === null || y === null) return []
      return [{ x, y, size, ...(typeof label === 'string' && label && { label }) }]
    })
    return { name, points }
  })
  const options: PointsOptions = {
    frame: read.frame(),
    format: read.format('format') ?? 'number',
    xFormat: read.xFormat(),
    sizeFormat: read.format('sizeFormat') ?? 'number',
    xLabel: read.text('xLabel'),
    yLabel: read.text('yLabel'),
    sizeLabel: read.text('sizeLabel'),
    legend: read.flag(props.legend, 'legend'),
    colors: read.colors(),
    references: read.references(),
    series,
  }
  const range = extent(series.flatMap(({ points }) => points.map(({ x }) => x)))
  checkReferences(options.references, inRange(range), read.reportMissing)
  return { options, issues: read.issues }
}

/** Places on a numeric x that has values in between. */
export const inRange = ([low, high]: [number, number] | [undefined, undefined]) => ({
  isEmpty: low === undefined,
  isOrdered: true,
  locate: (value: XValue): number | null =>
    typeof value === 'number' && low !== undefined && value >= low && value <= high ? value : null,
})

import { max } from 'd3-array'
import { arc, pie, type PieArcDatum } from 'd3-shape'
import { moveMark } from '../core/geometry.ts'
import type { DataLabelMark } from '../core/layout.ts'
import { colors, type Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import type { PartData } from '../core/parts.ts'
import { LINE_HEIGHT } from '../core/references.ts'
import { spread } from '../core/spread.ts'
import { type PartsKind, partsKind } from './parts-kind.ts'

/** More names than this do not fit around a pie. */
const MAX_NAMED = 8
/** A pie that would be smaller because of the names does without them. */
const MIN_RADIUS = 60
/** From the edge of the pie to a label. */
const REACH = 10
const HOLE = 0.62

type Slice = PieArcDatum<PartData>
type Size = { width: number; height: number }

/** Labels along the edge of a pie, and how far one had to move from its slice. */
function labelSlices(
  slices: Slice[],
  nameOf: (part: PartData) => string,
  { width, height }: Size,
  measure: Measure,
): { labels: DataLabelMark[]; radius: number; moved: number } {
  const widest = max(slices, ({ data }) => measure(nameOf(data))) ?? 0
  const beside = Math.min(widest, width * 0.3) + REACH + 4
  const radius = Math.max(24, Math.min(height / 2 - LINE_HEIGHT, width / 2 - beside))
  const edge = radius + REACH
  let moved = 0
  const labels = ([1, -1] as const).flatMap((side) => {
    const own = slices
      .map(({ startAngle, endAngle, data }) => ({ angle: (startAngle + endAngle) / 2, data }))
      .filter(({ angle }) => angle < Math.PI === side > 0)
    const wanted = own.map(({ angle }) => height / 2 - Math.cos(angle) * edge)
    const placed = spread(wanted, LINE_HEIGHT - 1, 0, height)
    return own.map(({ data }, index): DataLabelMark => {
      const y = placed[index]!
      moved = Math.max(moved, Math.abs(y - wanted[index]!))
      const away = Math.sqrt(Math.max(0, edge ** 2 - (y - height / 2) ** 2)) + 4
      return {
        x: width / 2 + side * away,
        y: y + 4,
        anchor: side > 0 ? 'start' : 'end',
        label: truncate(nameOf(data), width / 2 - away, measure),
        series: data.label,
      }
    })
  })
  return { labels, radius, moved }
}

/** A pie, or with a hole in the middle for the total a donut. */
export const pieKind = (type: 'pie' | 'donut'): PartsKind =>
  partsKind({
    type,
    hasLegend: ({ parts }) => parts.length > MAX_NAMED,
    layout({ data }, { width, height }, measure, { text }) {
      const { options, parts, whole, isKnown, format } = data
      const slices = pie<PartData>()
        .sort(null)
        .value(({ value }) => value)(parts)
      const size = { width, height }
      const shareOf = ({ share }: PartData) => share ?? ''
      const named = labelSlices(
        slices,
        (part) => `${shareOf(part)} ${part.label}`.trim(),
        size,
        measure,
      )
      const isNamed =
        options.legend === false ||
        (parts.length <= MAX_NAMED && named.moved <= LINE_HEIGHT && named.radius >= MIN_RADIUS)
      const isWide = ({ startAngle, endAngle }: Slice) =>
        (endAngle - startAngle) * named.radius > LINE_HEIGHT
      const { labels, radius } = isNamed
        ? named
        : labelSlices(slices.filter(isWide), shareOf, size, measure)

      const inner = type === 'donut' ? radius * HOLE : 0
      const [middleX, middleY] = [width / 2, height / 2]
      const total = format.short(whole ?? 0)
      const isRoomy = (isKnown || !whole) && measure(total) * 1.5 < inner * 1.7
      const shape = arc<Slice>().innerRadius(inner).outerRadius(radius)
      const full = arc()({
        innerRadius: inner,
        outerRadius: radius,
        startAngle: 0,
        endAngle: 2 * Math.PI,
      })!
      const place = { kind: 'path' as const, x: middleX, y: middleY }

      return {
        width,
        height,
        marks: whole
          ? slices.map((slice): Mark => ({
              ...place,
              path: shape(slice)!,
              fill: slice.data.color,
              // One slice alone has no neighbor to stand apart from.
              ...(slices.length > 1 && { stroke: colors.background, lineWidth: 1 }),
              series: slice.data.label,
            }))
          : // Nothing to divide, which is not the same as no data.
            [{ ...place, path: full, stroke: colors.axis }],
        labels: [
          ...(whole ? labels : []),
          ...(inner > 0 && isRoomy
            ? ([
                { x: middleX, y: middleY + 3, anchor: 'middle', label: total, large: true },
                { x: middleX, y: middleY + 18, anchor: 'middle', label: text.total, quiet: true },
              ] satisfies DataLabelMark[])
            : []),
        ],
        needsLegend: !isNamed || !whole,
        notes: whole ? [] : [text.allZero],
        find(x, y) {
          const [right, up] = [x - middleX, middleY - y]
          const distance = Math.hypot(right, up)
          if (!whole || distance > radius + 4 || distance < inner - 4) return null
          const angle = (Math.atan2(right, up) + 2 * Math.PI) % (2 * Math.PI)
          const index = slices.findIndex(
            ({ startAngle, endAngle }) => angle >= startAngle && angle < endAngle,
          )
          return index < 0 ? null : { index, series: 0 }
        },
        move: (active, key) => moveMark([parts.length], active, key),
        anchor({ index }) {
          const [x, y] = shape.centroid(slices[index]!)
          return { x: middleX + x, y: middleY + y }
        },
        highlight: ({ index }) => [
          {
            kind: 'path',
            class: 'tc-outline',
            transform: `translate(${middleX} ${middleY})`,
            d: shape(slices[index]!)!,
          },
        ],
      }
    },
  })

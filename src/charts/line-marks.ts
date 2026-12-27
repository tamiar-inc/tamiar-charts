import type { SeriesLayout } from '../core/layout.ts'
import { colors, lineStyles, type Mark, symbolPath } from '../core/marks.ts'
import type { SeriesData, SeriesModel } from '../core/series.ts'
import { thin } from '../core/thin.ts'

export type MarksOf = (model: SeriesModel, layout: SeriesLayout) => Mark[]

/** Points closer than this are drawn without symbols. */
const SYMBOL_SPACE = 26

const pick = (values: number[], indexes: number[]) => indexes.map((index) => values[index]!)

/** The two parts of a series; the dashed one starts at the last complete point. */
const parts = ({ firstIncomplete, values: { length } }: SeriesData) => [
  { incomplete: false, from: 0, to: firstIncomplete },
  ...(firstIncomplete < length
    ? [{ incomplete: true, from: Math.max(0, firstIncomplete - 1), to: length }]
    : []),
]

export const lineMarks: MarksOf = (model, layout) => {
  const line = (values: (number | null)[], from = 0, to = values.length) => {
    const x = layout.at.slice(from, to)
    const y = values.slice(from, to).map((value) => (value === null ? NaN : layout.value(value)))
    const kept = thin(x, y)
    return { kind: 'line' as const, x: pick(x, kept), y: pick(y, kept) }
  }
  return model.series.flatMap((series): Mark[] => {
    const style = { stroke: series.color, series: series.name }
    const ends = series.spans.map((span) => span && span[1])
    return [
      ...(series.previous ? [{ ...line(series.previous), ...style, ...lineStyles.previous }] : []),
      ...parts(series).map(({ incomplete, from, to }) => ({
        ...line(ends, from, to),
        ...style,
        ...lineStyles[incomplete ? 'incomplete' : 'line'],
      })),
      ...symbolMarks(series, model, layout),
    ]
  })
}

/** The last point, points without neighbors, and all of them when there is space. */
function symbolMarks(
  { spans, color, name, slot, firstIncomplete }: SeriesData,
  { options }: SeriesModel,
  layout: SeriesLayout,
): Mark[] {
  // An area only marks the points that no line shows.
  const onlyAlone = options.type === 'area'
  const last = onlyAlone ? -1 : spans.findLastIndex((span) => span !== null)
  const all = !onlyAlone && layout.slot >= SYMBOL_SPACE
  const shown = spans.flatMap((span, index) =>
    span && (all || index === last || (!spans[index - 1] && !spans[index + 1])) ? [index] : [],
  )
  const x = pick(layout.at, shown)
  const y = shown.map((index) => layout.value(spans[index]![1]))
  return thin(x, y).map((at) => ({
    kind: 'path',
    path: symbolPath(slot),
    x: x[at]!,
    y: y[at]!,
    series: name,
    ...(shown[at]! < firstIncomplete
      ? { fill: color, stroke: colors.background, lineWidth: 1 }
      : { fill: colors.background, stroke: color, lineWidth: 1.5 }),
  }))
}

export const areaMarks: MarksOf = (model, layout) => {
  const { stacked } = model.options
  const fills = model.series.flatMap((series) =>
    parts(series).map(({ incomplete, from, to }): Mark => {
      const spans = series.spans.slice(from, to)
      const [low, high] = [0, 1].map((edge) =>
        spans.map((span) => (span ? layout.value(span[edge]!) : NaN)),
      ) as [number[], number[]]
      const x = layout.at.slice(from, to)
      const kept = thin(x, low, high)
      return {
        kind: 'area',
        x: pick(x, kept),
        low: pick(low, kept),
        high: pick(high, kept),
        fill: series.color,
        opacity: stacked ? (incomplete ? 0.2 : 0.55) : incomplete ? 0.06 : 0.14,
        series: series.name,
      }
    }),
  )
  return [...fills, ...lineMarks(model, layout)]
}

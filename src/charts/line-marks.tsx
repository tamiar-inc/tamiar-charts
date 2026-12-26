import { area, line } from 'd3-shape'
import type { ReactElement } from 'react'
import type { SeriesLayout } from '../core/layout.ts'
import type { SeriesData, SeriesModel } from '../core/series.ts'
import type { Value } from '../core/read.ts'
import { SeriesGroup } from '../parts/series-group.tsx'
import { markerPath } from '../parts/swatch.tsx'

export type MarksProps = {
  model: SeriesModel
  layout: SeriesLayout
  /** The series to bring forward, if any. */
  emphasis: string | null
}

/** Points closer than this are drawn without markers. */
const MARKER_SPACE = 26

const isKnown = (value: unknown) => value !== null

export function LineMarks({ model, layout, emphasis }: MarksProps): ReactElement {
  const { firstIncomplete } = model
  const path = line<number | null>(
    (_, index) => layout.at[index]!,
    (value) => layout.value(value!),
  ).defined(isKnown)
  // The dashed part starts at the last complete point.
  const complete = (values: Value[]) => values.slice(0, firstIncomplete)
  const rest = (values: Value[]) =>
    values.map((value, index) => (index < firstIncomplete - 1 ? null : value))
  const partial = firstIncomplete < model.x.length

  return (
    <>
      {model.series.map((series, order) => {
        const ends = series.spans.map((span) => span && span[1])
        return (
          <SeriesGroup key={order} series={series} emphasis={emphasis}>
            {series.previous && (
              <path className="tc-previous" d={path(series.previous) ?? ''} stroke={series.color} />
            )}
            <path className="tc-line" d={path(complete(ends)) ?? ''} stroke={series.color} />
            {partial && (
              <path
                className="tc-line tc-dashed"
                d={path(rest(ends)) ?? ''}
                stroke={series.color}
              />
            )}
            <Markers
              series={series}
              layout={layout}
              firstIncomplete={firstIncomplete}
              only={model.options.type === 'area' ? 'alone' : undefined}
            />
          </SeriesGroup>
        )
      })}
    </>
  )
}

/** The last point, points without neighbors, and all of them when there is space. */
function Markers({
  series,
  layout,
  firstIncomplete,
  only,
}: {
  series: SeriesData
  layout: SeriesLayout
  firstIncomplete: number
  /** Marks just the points that no line shows. */
  only: 'alone' | undefined
}): ReactElement {
  const { spans } = series
  const last = only ? -1 : spans.findLastIndex(isKnown)
  const all = !only && layout.slot >= MARKER_SPACE
  return (
    <>
      {spans.map(
        (span, index) =>
          span &&
          (all || index === last || (!spans[index - 1] && !spans[index + 1])) && (
            <path
              key={index}
              className={index < firstIncomplete ? 'tc-marker' : 'tc-marker tc-hollow'}
              d={markerPath(series.slot)}
              transform={`translate(${layout.at[index]} ${layout.value(span[1])})`}
              {...(index < firstIncomplete ? { fill: series.color } : { stroke: series.color })}
            />
          ),
      )}
    </>
  )
}

export function AreaMarks({ model, layout, emphasis }: MarksProps): ReactElement {
  const { firstIncomplete, options } = model
  const shape = area<[number, number] | null>()
    .x((_, index) => layout.at[index]!)
    .y0((span) => layout.value(span![0]))
    .y1((span) => layout.value(span![1]))
    .defined(isKnown)
  const partial = firstIncomplete < model.x.length
  const fill = options.stacked ? 'tc-area tc-stacked' : 'tc-area'
  return (
    <>
      {model.series.map((series, order) => (
        <SeriesGroup key={order} series={series} emphasis={emphasis}>
          <path
            className={fill}
            d={shape(series.spans.slice(0, firstIncomplete)) ?? ''}
            fill={series.color}
          />
          {partial && (
            <path
              className={`${fill} tc-partial`}
              d={
                shape(
                  series.spans.map((span, index) => (index < firstIncomplete - 1 ? null : span)),
                ) ?? ''
              }
              fill={series.color}
            />
          )}
        </SeriesGroup>
      ))}
      <LineMarks model={model} layout={layout} emphasis={emphasis} />
    </>
  )
}

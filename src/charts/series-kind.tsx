import type { ReactElement } from 'react'
import { axisMarks, gridMarks } from '../core/axis-marks.ts'
import { axesNotes } from '../core/axes.ts'
import {
  describeMark,
  previousSwatch,
  seriesSwatch,
  summarize,
  tabulate,
  type TooltipContent,
} from '../core/describe.ts'
import { type Active, findMark, markBox, moveMark } from '../core/geometry.ts'
import { isDirect, layoutSeries, type SeriesLayout } from '../core/layout.ts'
import type { Props, Read, SeriesOptions, SeriesType } from '../core/read.ts'
import { readSeries } from '../core/read.ts'
import { createSeriesModel, hasValues, type SeriesModel } from '../core/series.ts'
import type { ChartText } from '../core/text.ts'
import type { XValue } from '../core/x.ts'
import type { LegendItem } from '../parts/legend.tsx'
import type { ChartType } from '../schema/specs.ts'
import type { MarksOf } from './line-marks.ts'
import {
  type ChartModel,
  type Context,
  DEFAULT_HEIGHT,
  type Kind,
  type SelectExtras,
} from './plotted-chart.tsx'

export type Selection = { x: XValue; series: string; value: number | null }
export type SeriesExtras = SelectExtras<Selection>
export type SeriesChartModel = ChartModel<Selection> & { data: SeriesModel }
export type SeriesKind = Kind<SeriesChartModel, Selection>

/** Line, area, bar and slope differ in their marks. */
export const seriesKind = (type: SeriesType, marksOf: MarksOf): SeriesKind =>
  presetKind({ type, marksOf, read: (spec, { loading }) => readSeries(type, spec, loading) })

type Preset<Options extends SeriesOptions> = {
  type: ChartType
  marksOf: MarksOf
  read: (spec: Props, context: Context) => Read<Options>
  /** Says what is special about the data. */
  adapt?: (data: SeriesModel, options: Options, context: Context) => SeriesModel
  /** Replaces the usual tooltip. */
  describe?: (
    data: SeriesModel,
    active: Active,
    context: Context,
    options: Options,
  ) => TooltipContent
  /** Replaces what onSelect gets, where the values of the spec are not the ones drawn. */
  select?: (active: Active, options: Options) => Selection
}

/** A type of its own that is drawn as one of the series types. */
export function presetKind<Options extends SeriesOptions>({
  type,
  marksOf,
  read,
  adapt = (data) => data,
  describe = (data, active, { locale, text }) => describeMark(data, active, locale, text),
  select,
}: Preset<Options>): SeriesKind {
  return {
    type,
    read(spec, context) {
      const { options, issues } = read(spec, context)
      const { locale, text, loading } = context
      const data = adapt(createSeriesModel(options, locale, text, loading), options, context)
      const model: SeriesChartModel = {
        ...chartModel(data, context),
        describe: (active) =>
          active.index < data.x.length && active.series < data.series.length
            ? describe(data, active, context, options)
            : null,
        ...(select && { select: (active) => select(active, options) }),
      }
      return { model, issues }
    },
    layout({ data }, { width, height }, measure, { locale, text }) {
      const layout = layoutSeries(data, width, height, measure, locale)
      const { horizontal, plot } = layout
      return {
        width,
        height,
        marks: [...gridMarks(layout), ...marksOf(data, layout), ...axisMarks(layout)],
        axes: layout,
        references: layout.references,
        labels: layout.dataLabels,
        notes: axesNotes(layout, layout.references, text),
        find: (x, y) => findMark(data, layout, x, y),
        move: (active, key) =>
          moveMark(
            data.series.map(() => data.x.length),
            active,
            key,
            horizontal,
          ),
        anchor(active) {
          const box = markBox(data, layout, active.series, active.index)
          const middle = layout.at[active.index]!
          if (horizontal) return { x: box ? box.x + box.width : plot.x, y: middle }
          return { x: middle, y: box ? box.y : plot.y + plot.height / 2 }
        },
        highlight: (active) => <Highlight model={data} layout={layout} active={active} />,
      }
    },
  }
}

function chartModel(
  data: SeriesModel,
  { text, loading }: Context,
): Omit<SeriesChartModel, 'describe'> {
  const { options } = data
  const legend = legendItems(data, text)
  const named = isDirect(data) ? options.series.length : options.frame.title ? 1 : 0
  return {
    data,
    frame: options.frame,
    empty: !hasValues(data) && !(loading && data.x.length > 0),
    height: defaultHeight(data),
    legend,
    showLegend: options.legend ?? legend.length > named,
    notes: data.notes,
    summary: summarize(data, text),
    table: () => tabulate(data, text),
    select({ index, series }) {
      const item = data.series[series]!
      return { x: data.x[index]!, series: item.name, value: item.values[index] ?? null }
    },
  }
}

/** Height of horizontal bars grows with their number, so that every name can be read. */
function defaultHeight({ options }: SeriesModel): number {
  if (!options.horizontal) return DEFAULT_HEIGHT
  const bars = options.stacked ? 1 : Math.max(1, options.series.length)
  return Math.max(DEFAULT_HEIGHT, options.x.length * Math.max(24, bars * 14) + 120)
}

function legendItems(model: SeriesModel, text: ChartText): LegendItem[] {
  const { options, series, x } = model
  const items: LegendItem[] = series.map((item) => ({
    name: item.name,
    label: item.label,
    swatch: seriesSwatch(model, item),
  }))
  const style = { color: 'currentColor', slot: 1 }
  const compared = series.filter((item) => item.previous)
  if (compared.length > 0) {
    items.push({
      name: options.compareLabel ?? text.previous,
      swatch: { ...previousSwatch(model, compared[0]!), ...(compared.length > 1 && style) },
      passive: true,
    })
  }
  if (series.some(({ firstIncomplete }) => firstIncomplete < x.length)) {
    items.push({ name: text.incomplete, swatch: { kind: 'incomplete', ...style }, passive: true })
  }
  return items
}

/** A band behind the active bars; a line and a dot per series on lines. */
function Highlight({
  model,
  layout,
  active,
}: {
  model: SeriesModel
  layout: SeriesLayout
  active: Active
}): ReactElement {
  const { plot, slot, horizontal } = layout
  const middle = layout.at[active.index]!
  if (model.options.type === 'bar') {
    const box = horizontal
      ? { x: 0, y: middle - slot / 2, width: plot.x + plot.width, height: slot }
      : { x: middle - slot / 2, y: plot.y, width: slot, height: plot.height }
    return <rect className="tc-band" {...box} />
  }
  return (
    <>
      <path className="tc-crosshair" d={`M${middle} ${plot.y}v${plot.height}`} />
      {model.series.map((series, order) => {
        const span = series.spans[active.index]
        return (
          span && (
            <circle
              key={order}
              className="tc-dot"
              cx={middle}
              cy={layout.value(span[1])}
              r={order === active.series && model.series.length > 1 ? 5.5 : 4}
              fill={series.color}
            />
          )
        )
      })}
    </>
  )
}

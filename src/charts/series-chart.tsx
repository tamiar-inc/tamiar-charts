import { type ComponentType, type ReactElement, useCallback, useMemo } from 'react'
import {
  describeMark,
  previousSwatch,
  seriesSwatch,
  summarize,
  tabulate,
} from '../core/describe.ts'
import { type Active, findMark, markBox, moveMark } from '../core/geometry.ts'
import { isDirect, layoutSeries, type SeriesLayout } from '../core/layout.ts'
import { createMeasure } from '../core/measure.ts'
import { type Props, readSeries, type SeriesType } from '../core/read.ts'
import { createSeriesModel, hasValues, type SeriesModel } from '../core/series.ts'
import type { ChartText } from '../core/text.ts'
import type { XValue } from '../core/x.ts'
import { Axes, Grid, ReferenceLines } from '../parts/axes.tsx'
import { DataLabel } from '../parts/data-label.tsx'
import { type ChartExtras, Frame, type Problem } from '../parts/frame.tsx'
import { Guard } from '../parts/guard.tsx'
import { Legend, type LegendItem, useEmphasis } from '../parts/legend.tsx'
import { Plot } from '../parts/plot.tsx'
import { useChartConfig } from '../parts/provider.tsx'
import { useSize } from '../parts/use-size.ts'
import type { MarksProps } from './line-marks.tsx'
import { useSettled } from './use-settled.ts'

export type Selection = { x: XValue; series: string; value: number | null }

export type SeriesExtras = ChartExtras & {
  /** A click, tap or Enter on a value. */
  onSelect?: ((selection: Selection) => void) | undefined
}

export const LABEL_SIZE = 11
const DEFAULT_HEIGHT = 320

/** Height of horizontal bars grows with their number, so that every name can be read. */
function defaultHeight({ options }: SeriesModel): number {
  if (!options.horizontal) return DEFAULT_HEIGHT
  const bars = options.stacked ? 1 : Math.max(1, options.series.length)
  return Math.max(DEFAULT_HEIGHT, options.x.length * Math.max(24, bars * 14) + 120)
}

type SeriesChartProps = {
  type: SeriesType
  Marks: ComponentType<MarksProps>
  props: SeriesExtras
}

/** Line, area, bar and slope are this chart with different marks. */
export function SeriesChart({ type, Marks, props }: SeriesChartProps): ReactElement {
  const config = useChartConfig(props.locale)
  const settled = useSettled(props)
  return (
    <Guard type={type} props={props} text={config.text} defaultHeight={DEFAULT_HEIGHT}>
      <SeriesBody type={type} Marks={Marks} props={props} settled={settled} {...config} />
    </Guard>
  )
}

function SeriesBody({
  type,
  Marks,
  props,
  settled,
  locale,
  text,
}: SeriesChartProps & { settled: Props; locale: string; text: ChartText }): ReactElement {
  const loading = props.loading === true
  const { options, issues } = readSeries(type, props as Props, loading, settled)
  const model = createSeriesModel(options, locale, text, loading)
  return (
    <SeriesView
      model={model}
      Marks={Marks}
      text={text}
      locale={locale}
      extras={props}
      problem={issues.length > 0 ? { message: text.error, fixes: issues } : null}
      empty={!hasValues(model) && !(loading && model.x.length > 0)}
    />
  )
}

function legendItems(model: SeriesModel, text: ChartText): LegendItem[] {
  const { options, series, x, firstIncomplete } = model
  const items: LegendItem[] = series.map((item) => ({
    name: item.name,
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
  if (firstIncomplete < x.length) {
    items.push({ name: text.incomplete, swatch: { kind: 'incomplete', ...style }, passive: true })
  }
  return items
}

function SeriesView({
  model,
  Marks,
  text,
  locale,
  extras,
  problem,
  empty,
}: {
  model: SeriesModel
  Marks: ComponentType<MarksProps>
  text: ChartText
  locale: string
  extras: SeriesExtras
  problem: Problem | null
  empty: boolean
}): ReactElement {
  const { options } = model
  const [plotRef, size] = useSize()
  const { emphasis, ...legend } = useEmphasis(options.series.map((item) => item.name))
  const layout = useMemo(
    () =>
      size &&
      layoutSeries(model, size.width, size.height, createMeasure(size.font, LABEL_SIZE), locale),
    [model, size, locale],
  )
  const items = legendItems(model, text)
  const loading = extras.loading === true
  const named = isDirect(model) ? options.series.length : options.frame.title || loading ? 1 : 0
  const showLegend = options.legend ?? items.length > named
  const summary = summarize(model, text)
  const notes = [
    ...(layout?.tear
      ? [(layout.tear.below ? text.axisStart : text.axisEnd)(layout.tear.label)]
      : []),
    ...(layout?.references.flatMap(({ text: place, note }) => (place ? [] : [`${note}.`])) ?? []),
    ...(layout
      ? [options.xLabel, options.yLabel].flatMap((label) =>
          !label || [layout.topLabel, layout.bottomLabel].includes(label) ? [] : [`${label}.`],
        )
      : []),
    ...model.notes,
  ]

  return (
    <Frame
      options={options.frame}
      type={text.types[options.type]}
      text={text}
      loading={loading}
      problem={problem}
      empty={empty}
      defaultHeight={defaultHeight(model)}
      legend={showLegend && <Legend items={items} text={text} {...legend} />}
      notes={notes}
      table={() => tabulate(model, text)}
      actions={extras.actions}
      className={extras.className}
      plotRef={plotRef}
    >
      {layout && (
        <SeriesPlot
          model={model}
          layout={layout}
          Marks={Marks}
          emphasis={emphasis}
          label={options.frame.title ? `${options.frame.title}. ${summary}` : summary}
          text={text}
          locale={locale}
          onSelect={extras.onSelect}
        />
      )}
    </Frame>
  )
}

function SeriesPlot({
  model,
  layout,
  Marks,
  emphasis,
  label,
  text,
  locale,
  onSelect,
}: MarksProps & {
  layout: SeriesLayout
  Marks: ComponentType<MarksProps>
  label: string
  text: ChartText
  locale: string
  onSelect: SeriesExtras['onSelect']
}): ReactElement {
  const { horizontal, plot } = layout
  const select = useCallback(
    ({ index, series }: Active) => {
      const item = model.series[series]!
      onSelect?.({ x: model.x[index]!, series: item.name, value: item.values[index] ?? null })
    },
    [model, onSelect],
  )
  const anchor = (active: Active) => {
    const box = markBox(model, layout, active.series, active.index)
    const middle = layout.at[active.index]!
    if (horizontal) return { x: box ? box.x + box.width : plot.x, y: middle }
    return { x: middle, y: box ? box.y : plot.y + plot.height / 2 }
  }

  // Hovering changes nothing here, so the marks are not drawn again.
  const marks = useMemo(
    () => <Marks model={model} layout={layout} emphasis={emphasis} />,
    [Marks, model, layout, emphasis],
  )

  return (
    <Plot
      width={layout.width}
      height={layout.height}
      label={label}
      text={text}
      find={(x, y) => findMark(model, layout, x, y)}
      move={(active, key) => moveMark(model, active, key, horizontal)}
      describe={(active) =>
        active.index < model.x.length && active.series < model.series.length
          ? describeMark(model, active, locale, text)
          : null
      }
      anchor={anchor}
      highlight={(active) => <Highlight model={model} layout={layout} active={active} />}
      onSelect={onSelect && select}
    >
      <Grid layout={layout} />
      {marks}
      <Axes layout={layout} />
      <ReferenceLines layout={layout} />
      {layout.dataLabels.map(({ series, label: value, ...place }, index) => (
        <g
          key={index}
          className={emphasis && model.series[series]!.name !== emphasis ? 'tc-dimmed' : ''}
        >
          <DataLabel {...place}>{value}</DataLabel>
        </g>
      ))}
    </Plot>
  )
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

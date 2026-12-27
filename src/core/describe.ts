import { extent } from 'd3-array'
import { formatChange } from './format.ts'
import type { Active } from './geometry.ts'
import type { lineStyles } from './marks.ts'
import type { SeriesData, SeriesModel } from './series.ts'
import type { ChartText } from './text.ts'

export type SwatchKind = keyof typeof lineStyles | 'point' | 'fill' | 'target' | 'empty'
export type Swatch = { kind: SwatchKind; color: string; slot: number }

export type TooltipRow = {
  swatch?: Swatch
  name: string
  value: string
  change?: string
  active?: boolean
}

export type TooltipContent = { title: string; note?: string; rows: TooltipRow[]; more?: string }

export type TableData = {
  columns: string[]
  rows: string[][]
  /** Which columns are text instead of numbers; without it, only the first. */
  texts?: boolean[]
}

export const seriesSwatch = (model: SeriesModel, series: SeriesData): Swatch => ({
  kind: model.options.type === 'line' || model.options.type === 'slope' ? 'line' : 'fill',
  color: series.color,
  slot: series.slot,
})

/** Earlier values are a thin line, or a mark across each bar. */
export const previousSwatch = (model: SeriesModel, series: SeriesData): Swatch => ({
  kind: model.options.type === 'bar' ? 'target' : 'previous',
  color: series.color,
  slot: series.slot,
})

const MAX_ROWS = 10

/** Series to list at an x: all, or the largest ones and the active one. */
function listed(model: SeriesModel, { index, series }: Active): Set<number> {
  const all = model.series.map((_, order) => order)
  if (all.length <= MAX_ROWS) return new Set(all)
  const size = (order: number) => Math.abs(model.series[order]!.values[index] ?? 0)
  const largest = all.toSorted((a, b) => size(b) - size(a))
  return new Set([series, ...largest].slice(0, MAX_ROWS))
}

export function describeMark(
  model: SeriesModel,
  active: Active,
  locale: string,
  text: ChartText,
  /** More about the value of a series, before how it changed. */
  detailOf: (order: number) => string | null = () => null,
): TooltipContent {
  const { index } = active
  const { full } = model.format
  const shown = listed(model, active)
  const isIncomplete = ({ firstIncomplete }: SeriesData) => index >= firstIncomplete
  const unfinished = model.series.every(isIncomplete)
  const rows = model.series.flatMap((series, order): TooltipRow[] => {
    if (!shown.has(order)) return []
    const value = series.values[index] ?? null
    const previous = series.previous?.[index] ?? null
    const row: TooltipRow = {
      swatch: seriesSwatch(model, series),
      name: series.label,
      value: value === null ? text.noData : full(value),
      active: order === active.series && model.series.length > 1,
    }
    if (value !== null && isIncomplete(series) && !unfinished) row.change = text.incomplete
    if (previous !== null && value !== null && !isIncomplete(series)) {
      row.change = formatChange(value, previous, model.options.format, locale, text.points)
    }
    const detail = value === null ? null : detailOf(order)
    if (detail) row.change = [detail, row.change].filter(Boolean).join(', ')
    if (previous === null) return [row]
    return [
      row,
      {
        swatch: previousSwatch(model, series),
        name: model.options.compareLabel ?? text.previous,
        value: full(previous),
      },
    ]
  })
  const total = model.totals?.[index] ?? null
  if (total !== null && model.series.length > 1) rows.push({ name: text.total, value: full(total) })
  const hidden = model.series.length - shown.size
  return {
    title: model.formatX(model.x[index]!),
    ...(unfinished && { note: text.incomplete }),
    rows,
    ...(hidden > 0 && { more: text.more(hidden) }),
  }
}

export const speak = ({ title, note, rows, more }: TooltipContent): string => {
  const active = rows.find((row) => row.active)
  const read = active ? [active, ...rows.filter((row) => row !== active)] : rows
  return [
    ...(title ? [note ? `${title}, ${note}` : title] : []),
    ...read.map((row) => [row.name, row.value, row.change].filter(Boolean).join(' ')),
    ...(more ? [more] : []),
  ].join('. ')
}

export const joinSentences = (sentences: string[]): string =>
  sentences
    .filter(Boolean)
    .map((sentence) => (/[.!?。]$/.test(sentence) ? sentence : `${sentence}.`))
    .join(' ')

export function summarize(model: SeriesModel, text: ChartText): string {
  const { x, formatX, series, format } = model
  const sentences = []
  if (x.length > 0) sentences.push(`${formatX(x[0]!)} – ${formatX(x.at(-1)!)}`)
  for (const { label: name, values } of series.slice(0, 5)) {
    const known = values.filter((value) => value !== null)
    if (known.length === 0) {
      sentences.push(`${name}: ${text.noData}`)
      continue
    }
    const [low, high] = extent(known) as [number, number]
    sentences.push(
      text.summary({
        name,
        first: format.full(known[0]!),
        last: format.full(known.at(-1)!),
        low: format.full(low),
        high: format.full(high),
      }),
    )
  }
  if (series.length > 5) sentences.push(text.more(series.length - 5))
  return joinSentences(sentences)
}

export function tabulate(model: SeriesModel, text: ChartText): TableData {
  const { options, series, format, totals } = model
  const cell = (value: number | null | undefined) => (value == null ? '–' : format.full(value))
  const compare = options.compareLabel ?? text.previous
  const summed = totals !== null && series.length > 1
  const unfinished = (index: number) =>
    series.length > 0 && series.every(({ firstIncomplete }) => index >= firstIncomplete)
  return {
    columns: [
      options.xLabel ?? '',
      ...series.flatMap(({ label: name, previous }) =>
        previous ? [name, `${name} (${compare})`] : [name],
      ),
      ...(summed ? [text.total] : []),
    ],
    rows: model.x.map((x, index) => [
      model.formatX(x) + (unfinished(index) ? ` (${text.incomplete})` : ''),
      ...series.flatMap(({ values, previous }) =>
        previous ? [cell(values[index]), cell(previous[index])] : [cell(values[index])],
      ),
      ...(summed ? [cell(totals[index])] : []),
    ]),
  }
}

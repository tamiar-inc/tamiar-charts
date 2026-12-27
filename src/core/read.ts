import { colorPattern } from './color.ts'
import type { ValueFormat, XFormat } from './format.ts'
import type { Issue, Report } from './issue.ts'
import type { XValue } from './x.ts'
import { type ResolvedX, resolveX } from './x.ts'

/*
 * Reads props that may be incomplete (still streaming) or wrong (written by a model) into
 * something that can always be drawn, and reports what is wrong.
 */

export type Value = number | null
export type Props = Readonly<Record<string, unknown>>

export type FrameOptions = {
  title?: string
  description?: string
  footnote?: string
  height?: number
}

export type Reference = { label: string; value?: number; x?: XValue }
export type SeriesType = 'line' | 'area' | 'bar' | 'slope'
export type SeriesInput = {
  name: string
  /** Shown in place of the name. */
  label?: string
  values: Value[]
  previous?: Value[]
  /** Drawn below zero although its values count up. */
  below?: boolean
  /** How many of its own last values are of periods that have not ended, if series differ. */
  incomplete?: number
}

export type SeriesOptions = {
  type: SeriesType
  frame: FrameOptions
  x: XValue[]
  resolved: ResolvedX
  series: SeriesInput[]
  format: ValueFormat
  xFormat?: XFormat
  xLabel?: string
  yLabel?: string
  legend?: boolean
  colors: Record<string, XValue>
  references: Reference[]
  compareLabel?: string
  incomplete: number
  stacked: boolean
  cumulative: boolean
  horizontal: boolean
}

export type NumberOptions = {
  frame: FrameOptions
  value: Value | undefined
  previous: Value
  compareLabel?: string
  format: ValueFormat
  trend: Value[]
  x: XValue[]
  xFormat?: XFormat
}

export type Read<Options> = { options: Options; issues: Issue[] }

const show = (value: unknown): string => {
  if (value === undefined) return 'missing'
  const text = typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? typeof value)
  return text.length > 40 ? `${text.slice(0, 39)}…` : text
}

const formats = new Set<unknown>(['number', 'compact', 'percent', 'duration'])
const isValueFormat = (value: unknown): value is ValueFormat =>
  formats.has(value) || (typeof value === 'string' && /^currency:[A-Z]{3}$/.test(value))

function createReader(props: Props) {
  const issues: Issue[] = []
  const report: Report = (path, message, fix) => {
    if (!issues.some((issue) => issue.path === path)) issues.push({ path, message, fix })
  }

  const text = (key: string): string | undefined => {
    const value = props[key]
    if (typeof value === 'string') return value || undefined
    if (value != null) report(key, `${key} is ${show(value)}`, 'Use a string.')
    return undefined
  }
  const flag = (key: string): boolean | undefined => {
    const value = props[key]
    if (typeof value === 'boolean') return value
    if (value != null) report(key, `${key} is ${show(value)}`, 'Use true or false.')
    return undefined
  }
  const list = (value: unknown, path: string, items: string): readonly unknown[] => {
    if (Array.isArray(value)) return value
    if (value != null) report(path, `${path} is ${show(value)}`, `Use an array of ${items}.`)
    return []
  }
  const number = (value: unknown, path: string, fix: string): Value => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (value != null) {
      const quoted = typeof value === 'string' && value.trim() !== '' && Number.isFinite(+value)
      report(
        path,
        `${path} is ${show(value)}`,
        quoted ? `Write the number without quotes: ${+value}.` : fix,
      )
    }
    return null
  }
  const values = (value: unknown, path: string): Value[] =>
    Array.from(list(value, path, 'numbers, with null where there is no data'), (item, index) =>
      item === null || Number.isFinite(item)
        ? (item as Value)
        : number(item, `${path}[${index}]`, 'Use a finite number, or null where there is no data.'),
    )
  const xValues = (): XValue[] =>
    Array.from(list(props.x, 'x', 'strings or numbers'), (item, index) => {
      if (typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))) {
        return item
      }
      report(`x[${index}]`, `x[${index}] is ${show(item)}`, 'Use a string or a finite number.')
      return ''
    })
  const format = (key: string): ValueFormat | undefined => {
    const value = props[key]
    if (isValueFormat(value)) return value
    if (value != null) {
      report(
        key,
        `${key} is ${show(value)}`,
        `Use number, compact, percent, duration, ${key === 'xFormat' ? 'date ' : ''}or currency:USD (any ISO 4217 code).`,
      )
    }
    return undefined
  }
  const xFormat = (): XFormat | undefined => (props.xFormat === 'date' ? 'date' : format('xFormat'))
  const frame = (): FrameOptions => {
    const heightFix = 'Use a number of pixels, e.g. 320, or leave it out.'
    const height = number(props.height, 'height', heightFix)
    if (height !== null && height <= 0) report('height', `height is ${height}`, heightFix)
    return {
      title: text('title'),
      description: text('description'),
      footnote: text('footnote'),
      height: height !== null && height > 0 ? height : undefined,
    }
  }
  return { issues, report, text, flag, list, number, values, xValues, format, xFormat, frame }
}

/** Title and the like of props that cannot be read otherwise. */
export const readFrame = (props: Props): FrameOptions => createReader(props).frame()

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The least a chart can be read at. */
export const MIN_HEIGHT = 80

/** While `loading`, what can still arrive is no issue; what is wrong already is one. */
export function readSeries(type: SeriesType, props: Props, loading = false): Read<SeriesOptions> {
  const read = createReader(props)
  const { report } = read
  const reportMissing: Report = loading ? () => {} : report

  const x = read.xValues()
  const items = read.list(props.series, 'series', '{name, values}')
  const series: SeriesInput[] = []
  items.forEach((item, index) => {
    const path = `series[${index}]`
    if (!isObject(item)) {
      if (item != null) report(path, `${path} is ${show(item)}`, 'Use {name, values}.')
      return
    }
    if (typeof item.name !== 'string' || item.name === '') {
      const reportName = item.name == null || item.name === '' ? reportMissing : report
      reportName(
        `${path}.name`,
        `${path}.name is ${show(item.name)}`,
        'Give every series a name, as a string.',
      )
    } else if (series.some((other) => other.name === item.name)) {
      // The start of another name, e.g. Pro of Pro Plus.
      const growing = index === items.length - 1 && Object.keys(item).at(-1) === 'name'
      const reportName = growing ? reportMissing : report
      reportName(
        `${path}.name`,
        `Two series are named ${show(item.name)}`,
        'Make every name unique.',
      )
    }
    const values = read.values(item.values, `${path}.values`)
    const previous = read.values(item.previous, `${path}.previous`)
    series.push({
      name: typeof item.name === 'string' ? item.name : '',
      values,
      ...(previous.length > 0 && { previous }),
    })
  })

  const colors: Record<string, XValue> = {}
  if (isObject(props.colors)) {
    for (const [name, color] of Object.entries(props.colors)) {
      const valid =
        typeof color === 'number'
          ? Number.isInteger(color) && color >= 1 && color <= 8
          : typeof color === 'string' && colorPattern.test(color)
      if (valid) colors[name] = color as XValue
      else {
        report(
          `colors.${name}`,
          `colors.${name} is ${show(color)}`,
          'Use a palette color 1 to 8, a hex color such as #1971ad, or var(--name).',
        )
      }
    }
  } else if (props.colors != null) {
    report('colors', `colors is ${show(props.colors)}`, 'Use an object: {"series name": 1}.')
  }

  const references: Reference[] = []
  read
    .list(props.references, 'references', '{label, value} or {label, x}')
    .forEach((item, index) => {
      const path = `references[${index}]`
      const wrong = (how: Report) =>
        how(path, `${path} is ${show(item)}`, 'Use {label, value} or {label, x}.')
      if (!isObject(item)) return wrong(report)
      const { label, x: at } = item
      const value = read.number(item.value, `${path}.value`, 'Use a finite number.')
      const hasX = typeof at === 'string' || (typeof at === 'number' && Number.isFinite(at))
      if ((label != null && typeof label !== 'string') || (at != null && !hasX)) wrong(report)
      else if (value !== null && hasX) wrong(report)
      else if (typeof label !== 'string' || (value === null && !hasX)) wrong(reportMissing)
      else references.push(value === null ? { label, x: at as XValue } : { label, value })
    })

  const incompleteFix = 'Use the count of unfinished periods, e.g. 1, or leave it out.'
  const incomplete = read.number(props.incomplete, 'incomplete', incompleteFix) ?? 0
  if (!Number.isInteger(incomplete) || incomplete < 0) {
    report('incomplete', `incomplete is ${incomplete}`, incompleteFix)
  }

  const xFormat = read.xFormat()
  const options: SeriesOptions = {
    type,
    frame: read.frame(),
    x,
    series,
    resolved: resolveX(type, x, xFormat),
    format: read.format('format') ?? 'number',
    xFormat,
    xLabel: read.text('xLabel'),
    yLabel: read.text('yLabel'),
    legend: read.flag('legend'),
    colors,
    references,
    compareLabel: read.text('compareLabel'),
    incomplete: Math.max(0, Math.trunc(incomplete)),
    stacked: type !== 'line' && type !== 'slope' && read.flag('stacked') === true,
    cumulative: type === 'line' && read.flag('cumulative') === true,
    horizontal: type === 'bar' && read.flag('horizontal') === true,
  }
  if (x.length === 0 && series.some(({ values }) => values.some((value) => value !== null))) {
    reportMissing(
      'x',
      `x is ${show(props.x)}`,
      'Give one x per value, as an array of strings or numbers.',
    )
  }
  checkSeries(options, report, reportMissing)
  return { options, issues: read.issues }
}

/** Rules between props: what cannot be drawn truthfully is an issue. */
function checkSeries(options: SeriesOptions, report: Report, reportMissing: Report): void {
  const { type, x, resolved, series, stacked, references } = options
  const ordered = resolved.kind !== 'category'
  if (ordered) {
    const seen = new Set<number>()
    resolved.at.forEach((at, index) => {
      if (seen.has(at)) {
        report(
          `x[${index}]`,
          `x[${index}] is ${show(x[index])}, which x already has`,
          'Give every date or number once. Time zone offsets are ignored, so write all times in one, e.g. UTC.',
        )
      }
      seen.add(at)
    })
  }
  if (type === 'slope' && x.length > 0 && x.length !== 2) {
    const reportCount = x.length < 2 ? reportMissing : report
    reportCount(
      'x',
      `x has ${x.length} values`,
      'A slope chart needs exactly two x; use line for more.',
    )
  }
  series.forEach((item, index) => {
    if (!stacked) return
    if (item.previous) {
      report(
        `series[${index}].previous`,
        'previous cannot be shown in a stacked chart',
        'Remove previous, or remove stacked.',
      )
    }
    const negative = item.values.findIndex((value) => value !== null && value < 0)
    if (type === 'area' && negative >= 0) {
      report(
        `series[${index}].values[${negative}]`,
        `A stacked area cannot show the negative value ${item.values[negative]}`,
        'Use a stacked bar chart, or remove stacked.',
      )
    }
  })
  if (x.length === 0) return
  references.forEach((reference, index) => {
    if (reference.x === undefined || resolved.locate(reference.x) !== null) return
    reportMissing(
      `references[${index}].x`,
      `The reference x ${show(reference.x)} is not within x`,
      ordered ? 'Use an x between the first and the last x.' : 'Use one of the values of x.',
    )
  })
}

export function readNumber(props: Props, loading = false): Read<NumberOptions> {
  const read = createReader(props)
  const trend = read.values(props.trend, 'trend')
  const x = read.xValues()
  const options: NumberOptions = {
    frame: read.frame(),
    value:
      props.value === undefined
        ? undefined
        : read.number(props.value, 'value', 'Use a finite number, or null if there is no value.'),
    previous: read.number(props.previous, 'previous', 'Use a finite number, or leave it out.'),
    compareLabel: read.text('compareLabel'),
    format: read.format('format') ?? 'number',
    trend,
    // An x that is still arriving would hide the rest of the trend.
    x: loading && x.length < trend.length ? [] : x,
    xFormat: read.xFormat(),
  }
  return { options, issues: read.issues }
}

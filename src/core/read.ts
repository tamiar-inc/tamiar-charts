import type { ValueFormat, XFormat } from './format.ts'
import type { Issue, Report } from './issue.ts'
import type { XValue } from './x.ts'
import { resolveX } from './x.ts'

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
export type SeriesInput = { name: string; values: Value[]; previous?: Value[] }

export type SeriesOptions = {
  type: SeriesType
  frame: FrameOptions
  x: XValue[]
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
  const text = typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? typeof value)
  return text.length > 40 ? `${text.slice(0, 39)}…` : text
}

const cssColor =
  /^(#[\da-f]{3,8}|[a-z]+|(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([\d\s.,%/a-z+-]*\)|var\(--[\w-]+\))$/i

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
  const list = (value: unknown, path: string): readonly unknown[] => {
    if (Array.isArray(value)) return value
    if (value != null) report(path, `${path} is ${show(value)}`, 'Use an array.')
    return []
  }
  const number = (value: unknown, path: string): Value => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (value != null) {
      report(
        path,
        `${path} is ${show(value)}`,
        'Use a finite number, or null where there is no data.',
      )
    }
    return null
  }
  const values = (value: unknown, path: string): Value[] =>
    Array.from(list(value, path), (item, index) => number(item, `${path}[${index}]`))
  const xValues = (): XValue[] =>
    Array.from(list(props.x, 'x'), (item, index) => {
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
        'Use number, compact, percent, duration or currency:USD (any ISO 4217 code).',
      )
    }
    return undefined
  }
  const xFormat = (): XFormat | undefined => (props.xFormat === 'date' ? 'date' : format('xFormat'))
  const frame = (): FrameOptions => {
    const height = number(props.height, 'height')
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

export function readSeries(type: SeriesType, props: Props, loading = false): Read<SeriesOptions> {
  const read = createReader(props)
  const { report } = read

  let x = read.xValues()
  const series: SeriesInput[] = []
  read.list(props.series, 'series').forEach((item, index) => {
    const path = `series[${index}]`
    if (!isObject(item)) {
      if (item != null) report(path, `${path} is ${show(item)}`, 'Use {name, values}.')
      return
    }
    if (typeof item.name !== 'string' || item.name === '') {
      report(`${path}.name`, `${path} has no name`, 'Give every series a name.')
    } else if (series.some((other) => other.name === item.name)) {
      report(`${path}.name`, `Two series are named ${show(item.name)}`, 'Make every name unique.')
    }
    const values = read.values(item.values, `${path}.values`)
    const previous = read.values(item.previous, `${path}.previous`)
    series.push({
      name: typeof item.name === 'string' ? item.name : '',
      values,
      ...(previous.length > 0 && { previous }),
    })
  })
  if (loading) {
    // The last item may be cut off, e.g. 12 of 1200 or 2026-01 of 2026-01-31.
    if (series.length === 0) x = x.slice(0, -1)
    for (const item of series) {
      if (item.values.length < x.length) item.values.pop()
      if (item.previous && item.previous.length < x.length) item.previous.pop()
    }
  }

  const colors: Record<string, XValue> = {}
  if (isObject(props.colors)) {
    for (const [name, color] of Object.entries(props.colors)) {
      const valid =
        typeof color === 'number'
          ? Number.isInteger(color) && color >= 1 && color <= 8
          : typeof color === 'string' && cssColor.test(color)
      if (valid) colors[name] = color as XValue
      else {
        report(
          `colors.${name}`,
          `colors.${name} is ${show(color)}`,
          'Use a palette color 1 to 8, or a CSS color such as #1971ad.',
        )
      }
    }
  } else if (props.colors != null) {
    report('colors', `colors is ${show(props.colors)}`, 'Use an object: {"series name": 1}.')
  }

  const references: Reference[] = []
  read.list(props.references, 'references').forEach((item, index) => {
    const path = `references[${index}]`
    const value = isObject(item) ? read.number(item.value, `${path}.value`) : null
    const at = isObject(item) ? item.x : undefined
    const hasX = typeof at === 'string' || (typeof at === 'number' && Number.isFinite(at))
    if (!isObject(item) || typeof item.label !== 'string' || (value === null) === !hasX) {
      report(path, `${path} is ${show(item)}`, 'Use {label, value} or {label, x}.')
    } else {
      references.push(
        value === null ? { label: item.label, x: at as XValue } : { label: item.label, value },
      )
    }
  })

  const incomplete = read.number(props.incomplete, 'incomplete') ?? 0
  if (!Number.isInteger(incomplete) || incomplete < 0) {
    report(
      'incomplete',
      `incomplete is ${incomplete}`,
      'Use the count of unfinished periods, e.g. 1.',
    )
  }

  const options: SeriesOptions = {
    type,
    frame: read.frame(),
    x,
    series,
    format: read.format('format') ?? 'number',
    xFormat: read.xFormat(),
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
  checkSeries(options, report)
  return { options, issues: loading ? [] : read.issues }
}

/** Rules between props: what cannot be drawn truthfully is an issue. */
function checkSeries(options: SeriesOptions, report: Report): void {
  const { type, x, series, stacked, references } = options
  const resolved = resolveX(type, x, options.xFormat)
  const ordered = resolved.kind !== 'category'
  if (ordered) {
    const seen = new Set<XValue>()
    x.forEach((value, index) => {
      if (seen.has(value)) {
        report(`x[${index}]`, `x has ${show(value)} twice`, 'Give every date or number once.')
      }
      seen.add(value)
    })
  }
  if (type === 'slope' && x.length > 0 && x.length !== 2) {
    report('x', `x has ${x.length} values`, 'A slope chart needs exactly two x; use line for more.')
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
    report(
      `references[${index}].x`,
      `The reference x ${show(reference.x)} is not within x`,
      ordered ? 'Use an x between the first and the last x.' : 'Use one of the values of x.',
    )
  })
}

export function readNumber(props: Props, loading = false): Read<NumberOptions> {
  const read = createReader(props)
  const options: NumberOptions = {
    frame: read.frame(),
    value: props.value === undefined ? undefined : read.number(props.value, 'value'),
    previous: read.number(props.previous, 'previous'),
    compareLabel: read.text('compareLabel'),
    format: read.format('format') ?? 'number',
    trend: read.values(props.trend, 'trend'),
    x: read.xValues(),
    xFormat: read.xFormat(),
  }
  return { options, issues: loading ? [] : read.issues }
}

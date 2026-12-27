import { colorPattern } from './color.ts'
import type { ValueFormat, XFormat } from './format.ts'
import { type Issue, type Report, reporter } from './issue.ts'
import { type Direction, directions } from './direction.ts'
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

/** The least a chart can be read at. */
export const MIN_HEIGHT = 80
export const MAX_HEIGHT = 4000

export const show = (value: unknown): string => {
  if (value === undefined) return 'missing'
  const text = typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? typeof value)
  return text.length > 40 ? `${text.slice(0, 39)}…` : text
}

const formats = new Set<unknown>(['number', 'compact', 'percent', 'duration'])
const isValueFormat = (value: unknown): value is ValueFormat =>
  formats.has(value) || (typeof value === 'string' && /^currency:[A-Z]{3}$/.test(value))

export type Item = { item: Record<string, unknown>; path: string; index: number; isLast: boolean }

/** While `loading`, what can still arrive is no issue; what is wrong already is one. */
export function createReader(props: Props, loading = false) {
  const issues: Issue[] = []
  const report = reporter(issues)
  const reportMissing: Report = loading ? () => {} : report

  const text = (key: string): string | undefined => {
    const value = props[key]
    if (typeof value === 'string') return value || undefined
    if (value != null) report(key, `${key} is ${show(value)}`, 'Use a string.')
    return undefined
  }
  const flag = (value: unknown, path: string): boolean | undefined => {
    if (typeof value === 'boolean') return value
    if (value != null) report(path, `${path} is ${show(value)}`, 'Use true or false.')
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
      const digits = typeof value === 'string' && value.replace(/,(?=\d{3}(\D|$))/g, '').trim()
      const quoted = digits !== false && digits !== '' && Number.isFinite(+digits)
      report(
        path,
        `${path} is ${show(value)}`,
        quoted ? `Write the number without quotes: ${+digits}.` : fix,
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
  /** The values of x, or of y. */
  const places = (key: 'x' | 'y'): XValue[] =>
    Array.from(list(props[key], key, 'strings or numbers'), (item, index) => {
      if (typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))) {
        return item
      }
      const path = `${key}[${index}]`
      report(path, `${path} is ${show(item)}`, 'Use a string or a finite number.')
      return ''
    })
  const formatOf = (value: unknown, path: string, more = ''): ValueFormat | undefined => {
    if (isValueFormat(value)) return value
    if (value != null) {
      report(
        path,
        `${path} is ${show(value)}`,
        `Use number, compact, percent, duration, ${more}or currency:USD (any ISO 4217 code).`,
      )
    }
    return undefined
  }
  const xFormatOf = (value: unknown, path: string): XFormat | undefined =>
    value === 'date' || value === 'year' ? value : formatOf(value, path, 'year, date, ')
  const format = (key: string) => formatOf(props[key], key)
  const xFormat = () => xFormatOf(props.xFormat, 'xFormat')
  const frame = (): FrameOptions => {
    const heightFix = 'Use a number of pixels, e.g. 320, or leave it out.'
    const height = number(props.height, 'height', heightFix)
    if (height !== null && height <= 0) report('height', `height is ${height}`, heightFix)
    return {
      title: text('title'),
      description: text('description'),
      footnote: text('footnote'),
      // One over 0 but out of range is only reported by `validate`; the type has a default.
      height: height !== null && height >= MIN_HEIGHT && height <= MAX_HEIGHT ? height : undefined,
    }
  }
  /** The objects of a list; `shape` says what each should look like. */
  const items = (value: unknown, path: string, shape: string): Item[] =>
    list(value, path, shape).flatMap((item, index, { length }) => {
      const own = `${path}[${index}]`
      if (isObject(item)) return [{ item, path: own, index, isLast: index === length - 1 }]
      const how = item == null ? reportMissing : report
      how(own, `${own} is ${show(item)}`, `Use ${shape}, or leave it out.`)
      return []
    })
  /** The text that tells an item from the others in `taken`. */
  const name = (
    { item, path, isLast }: Item,
    key: string,
    taken: { has: (name: string) => boolean },
    fix: string,
  ): string => {
    const value = item[key]
    if (typeof value !== 'string' || value === '') {
      const reportName = value == null || value === '' ? reportMissing : report
      reportName(`${path}.${key}`, `${path}.${key} is ${show(value)}`, fix)
      return ''
    }
    if (taken.has(value)) {
      // The start of another name, e.g. Pro of Pro Plus.
      const growing = isLast && Object.keys(item).at(-1) === key
      const reportName = growing ? reportMissing : report
      reportName(`${path}.${key}`, `${show(value)} is there twice`, `Make every ${key} unique.`)
    }
    return value
  }
  /** A number that cannot be left out. */
  const amount = (
    { item, path }: Item,
    key: string,
    fix: string,
    { min = -Infinity } = {},
  ): Value => {
    const value = number(item[key], `${path}.${key}`, fix)
    if (value === null) reportMissing(`${path}.${key}`, `${path}.${key} is missing`, fix)
    else if (value < min) report(`${path}.${key}`, `${path}.${key} is ${value}`, fix)
    return value !== null && value >= min ? value : null
  }

  const colors = (): Record<string, XValue> => {
    const found: Record<string, XValue> = {}
    if (isObject(props.colors)) {
      for (const [key, color] of Object.entries(props.colors)) {
        const valid =
          typeof color === 'number'
            ? Number.isInteger(color) && color >= 1 && color <= 8
            : typeof color === 'string' && colorPattern.test(color)
        if (valid) found[key] = color as XValue
        else {
          report(
            `colors.${key}`,
            `colors.${key} is ${show(color)}`,
            'Use a palette color 1 to 8, or a hex color such as #1971ad.',
          )
        }
      }
    } else if (props.colors != null) {
      report('colors', `colors is ${show(props.colors)}`, 'Use an object: {"series name": 1}.')
    }
    return found
  }

  const references = (): Reference[] =>
    items(props.references, 'references', '{label, value} or {label, x}').flatMap(
      ({ item, path }): Reference[] => {
        const wrong = (how: Report) => {
          how(path, `${path} is ${show(item)}`, 'Use {label, value} or {label, x}.')
          return []
        }
        const { label, x: at } = item
        const value = number(item.value, `${path}.value`, 'Use a finite number.')
        const hasX = typeof at === 'string' || (typeof at === 'number' && Number.isFinite(at))
        if ((label != null && typeof label !== 'string') || (at != null && !hasX)) {
          return wrong(report)
        }
        if (value !== null && hasX) return wrong(report)
        if (typeof label !== 'string' || (value === null && !hasX)) return wrong(reportMissing)
        return [value === null ? { label, x: at as XValue } : { label, value }]
      },
    )

  const count = (value: unknown, path: string): number => {
    const fix = 'Use the count of unfinished periods, e.g. 1, or leave it out.'
    const found = number(value, path, fix) ?? 0
    if (!Number.isInteger(found) || found < 0) report(path, `${path} is ${found}`, fix)
    return Math.max(0, Math.trunc(found))
  }

  return {
    props,
    issues,
    report,
    reportMissing,
    text,
    flag,
    list,
    number,
    values,
    places,
    format,
    formatOf,
    xFormat,
    xFormatOf,
    frame,
    items,
    name,
    amount,
    colors,
    references,
    count,
  }
}

export type Reader = ReturnType<typeof createReader>

/** Title and the like of props that cannot be read otherwise. */
export const readFrame = (props: Props): FrameOptions => createReader(props).frame()

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function readSeries(type: SeriesType, props: Props, loading = false): Read<SeriesOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read

  const x = read.places('x')
  const names = new Set<string>()
  const series = read.items(props.series, 'series', '{name, values}').map((found): SeriesInput => {
    const { item, path } = found
    const name = read.name(found, 'name', names, 'Give every series a name, as a string.')
    names.add(name)
    const values = read.values(item.values, `${path}.values`)
    const previous = read.values(item.previous, `${path}.previous`)
    return { name, values, ...(previous.length > 0 && { previous }) }
  })
  const references = read.references()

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
    legend: read.flag(props.legend, 'legend'),
    colors: read.colors(),
    references,
    compareLabel: read.text('compareLabel'),
    incomplete: read.count(props.incomplete, 'incomplete'),
    stacked: type !== 'line' && type !== 'slope' && read.flag(props.stacked, 'stacked') === true,
    cumulative: type === 'line' && read.flag(props.cumulative, 'cumulative') === true,
    horizontal: type === 'bar' && read.flag(props.horizontal, 'horizontal') === true,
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
  checkReferences(
    references,
    { locate: resolved.locate, isEmpty: x.length === 0, isOrdered: ordered },
    reportMissing,
  )
}

/** A reference to an x has to be in the chart; what is not there yet may still come. */
export function checkReferences(
  references: Reference[],
  {
    locate,
    isEmpty,
    isOrdered,
  }: { locate: ResolvedX['locate']; isEmpty: boolean; isOrdered: boolean },
  reportMissing: Report,
): void {
  if (isEmpty) return
  references.forEach((reference, index) => {
    if (reference.x === undefined || locate(reference.x) !== null) return
    reportMissing(
      `references[${index}].x`,
      `The reference x ${show(reference.x)} is not within x`,
      isOrdered ? 'Use an x between the first and the last x.' : 'Use one of the values of x.',
    )
  })
}

export function readDirection({ props, report }: Reader, usual: Direction): Direction {
  const { direction = null } = props
  const known = directions.find((name) => name === direction)
  if (direction !== null && !known) {
    report('direction', `direction is ${show(direction)}`, 'Use right or down.')
  }
  return known ?? usual
}

export function readNumber(props: Props, loading = false): Read<NumberOptions> {
  const read = createReader(props, loading)
  const trend = read.values(props.trend, 'trend')
  const x = read.places('x')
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

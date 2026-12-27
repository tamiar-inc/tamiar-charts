import type * as z from 'zod'
import { parseDate } from '../core/date.ts'
import type { Issue } from '../core/issue.ts'
import type { Props, SeriesOptions } from '../core/read.ts'
import { readers } from '../core/readers.ts'
import { chartSchema, type ChartSpec, type ChartType, specSchemas } from './specs.ts'

export type Validation = { ok: true; spec: ChartSpec } | { ok: false; errors: Issue[] }

/** Checks a spec from outside, e.g. written by a model. Optional props may be null. */
export function validate(input: unknown): Validation {
  const given = withoutNulls(input)
  const result = chartSchema.safeParse(given)
  if (!result.success) {
    const type = (given as { type?: unknown } | null)?.type
    const known = typeof type === 'string' && type in specSchemas ? (type as ChartType) : null
    const found = known ? readers[known](given as Props).issues : []
    const errors = result.error.issues.flatMap((issue) => explain(issue, given, known, found))
    return { ok: false, errors: onePerPath(errors) }
  }
  const spec = result.data
  const { options, issues } = readers[spec.type](spec)
  const errors = onePerPath([...issues, ...checkExact(spec, options)])
  return errors.length > 0 ? { ok: false, errors } : { ok: true, spec }
}

/** Several rules can lead to advice about the same place. */
function onePerPath(errors: Issue[]): Issue[] {
  const paths = errors.map((error) => error.path)
  return errors.filter((error, index) => paths.indexOf(error.path) === index)
}

/** Models write null for props they leave out; it only says something as a value of these. */
function withoutNulls(input: unknown, isValued = true): unknown {
  if (Array.isArray(input)) return input.map((item) => withoutNulls(item, isValued))
  if (typeof input !== 'object' || input === null) return input
  return Object.fromEntries(
    Object.entries(input)
      .filter(([key, value]) => value !== null || (isValued && key === 'value'))
      .map(([key, value]) => [key, withoutNulls(value, key === 'nodes')]),
  )
}

function sameLength(
  path: string,
  values: unknown[] | undefined,
  expected: number | undefined,
  along: 'x' | 'y' | 'columns' = 'x',
): Issue[] {
  if (!values || expected === undefined || values.length === expected) return []
  const [items, one] = { x: ['values', 'x'], y: ['rows', 'y'], columns: ['cells', 'column'] }[along]
  return [
    {
      path,
      message: `${path} has ${values.length} ${items} but ${along} has ${expected}`,
      fix: `Give one per ${one}, and null where there is no data.`,
    },
  ]
}

/** What a chart still draws, with a note, but a finished spec should not have. */
function checkExact(spec: ChartSpec, options: object): Issue[] {
  switch (spec.type) {
    case 'number':
      return [...sameLength('trend', spec.trend, spec.x?.length), ...oddDates(spec.x ?? [])]
    case 'line':
    case 'area':
    case 'bar':
    case 'slope':
    case 'lifecycle':
    case 'stickiness':
      return checkSeries(spec, options as SeriesOptions)
    case 'pie':
    case 'donut':
    case 'proportion':
      return knownNames(
        spec.colors,
        spec.parts.map(({ label }) => label),
      )
    case 'scatter':
      return knownNames(spec.colors, namesOf(spec.series))
    case 'box':
      return [
        ...oddDates(
          spec.boxes.map(({ label }) => label),
          (index) => `boxes[${index}].label`,
        ),
        ...notTooMany('incomplete', spec.incomplete, spec.boxes.length, 'boxes'),
      ]
    case 'retention':
    case 'retention-curve':
      return [
        ...('colors' in spec ? knownNames(spec.colors, namesOf(spec.series)) : []),
        ...spec.series.flatMap(({ values, incomplete }, index) =>
          notTooMany(
            `series[${index}].incomplete`,
            incomplete,
            values.filter((value) => value !== null).length,
            `series[${index}].values`,
          ),
        ),
      ]
    case 'heatmap':
      return [
        ...sameLength('values', spec.values, spec.y.length, 'y'),
        ...spec.values.flatMap((row, index) => sameLength(`values[${index}]`, row, spec.x.length)),
        ...oddDates(spec.x),
        ...oddDates(spec.y, (index) => `y[${index}]`),
      ]
    case 'table':
      return spec.rows.flatMap((row, index) =>
        sameLength(`rows[${index}]`, row, spec.columns.length, 'columns'),
      )
    default:
      return []
  }
}

type SeriesSpec = Extract<ChartSpec, { x: unknown[]; series: { values: unknown[] }[] }>

function checkSeries(spec: SeriesSpec, options: SeriesOptions): Issue[] {
  const items: { values: unknown[]; previous?: unknown[] }[] = spec.series
  return [
    ...items.flatMap(({ values, previous }, index) => [
      ...sameLength(`series[${index}].values`, values, spec.x.length),
      ...sameLength(`series[${index}].previous`, previous, spec.x.length),
    ]),
    ...oddDates(options.x),
    ...('colors' in spec ? knownNames(spec.colors, namesOf(options.series)) : []),
    ...notTooMany('incomplete', options.incomplete, spec.x.length, 'x'),
  ]
}

const namesOf = (series: { name: string }[]) => series.map(({ name }) => name)

function knownNames(colors: object = {}, names: string[]): Issue[] {
  return Object.keys(colors)
    .filter((name) => !names.includes(name))
    .map((name) => ({
      path: `colors.${name}`,
      message: `Nothing is named "${name}"`,
      fix: `Use one of ${names.map((other) => `"${other}"`).join(', ')}, or remove it.`,
    }))
}

function notTooMany(path: string, incomplete = 0, count: number, of: string): Issue[] {
  if (incomplete <= count) return []
  return [
    {
      path,
      message: `${path} is ${incomplete} but ${of} has ${count} values`,
      fix: `Use how many of the last ${of === 'x' || of === 'boxes' ? of : 'values'} have not ended yet.`,
    },
  ]
}

/** One wrong date would turn a time axis into categories. */
function oddDates(
  x: readonly unknown[],
  pathAt = (index: number): string => `x[${index}]`,
): Issue[] {
  const odd = x.flatMap((value, index) =>
    typeof value === 'string' && parseDate(value) ? [] : [index],
  )
  if (odd.length === 0 || odd.length >= x.length / 2) return []
  return odd.map((index) => ({
    path: pathAt(index),
    message: `${pathAt(index)} is ${JSON.stringify(x[index])}, which is not a date like the others`,
    fix: 'Use an ISO date such as 2026-01-31.',
  }))
}

const pathOf = (path: readonly PropertyKey[]): string =>
  path.reduce<string>(
    (text, key) =>
      typeof key === 'number' ? `${text}[${key}]` : `${text}${text && '.'}${String(key)}`,
    '',
  )

/** What to give for a prop that is needed but missing. */
const needed: Record<string, string> = {
  x: 'Give an array of strings or numbers.',
  series: 'Give an array of {name, values}.',
  name: 'Give every series a name, as a string.',
  values: 'Give one number per x, and null where there is no data.',
  value: 'Give a number, or null if there is no value.',
  trend: 'Give one number per x, and null where there is no data.',
  parts: 'Give an array of {label, value}.',
  steps: 'Give an array of {label, value}.',
  points: 'Give an array of {x, y}.',
  boxes: 'Give an array of {label, min, q1, median, q3, max}.',
  y: 'Give an array of strings or numbers.',
  nodes: 'Give an array of {id, label}.',
  columns: 'Give an array of {label}.',
  rows: 'Give an array of rows, each with one cell per column.',
  links: 'Give an array of {source, target}.',
  size: 'Give how many people the cohort has.',
  bins: 'Give an array of {from, to, count}.',
}

function explain(
  issue: z.core.$ZodIssue,
  input: unknown,
  type: ChartType | null,
  found: Issue[],
): Issue[] {
  const path = pathOf(issue.path)
  const top = issue.path.length === 0
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => {
      const props = top && type ? Object.keys(specSchemas[type].shape) : []
      const free = props.filter((other) => !(other in (input as object)))
      const close = free.find((other) => isClose(key, other))
      return {
        path: pathOf([...issue.path, key]),
        message: `${key} is not a prop of ${top ? type : path}`,
        fix: close ? `Did you mean ${close}?` : 'Remove it.',
      }
    })
  }
  if (top) {
    const fix = 'Pass an object such as {"type": "line", "x": [], "series": []}.'
    return [{ path, message: 'The spec is not an object', fix }]
  }

  const value = issue.path.reduce<unknown>(
    (parent, key) => (parent as Record<PropertyKey, unknown> | null | undefined)?.[key],
    input,
  )
  const message = `${path} is ${JSON.stringify(value)?.slice(0, 60) ?? 'missing'}`
  if (path === 'type') {
    const types = Object.keys(specSchemas)
    const close = types.find(
      (other) => typeof value === 'string' && value.toLowerCase().includes(other),
    )
    return [
      {
        path,
        message,
        fix: `Use one of ${types.join(', ')}${close ? `, probably ${close}` : ''}.`,
      },
    ]
  }
  // Charts say the same about their props when they draw.
  for (let length = issue.path.length; length > 0; length--) {
    const same = found.find((other) => other.path === pathOf(issue.path.slice(0, length)))
    if (same) return [same]
  }
  if (issue.code === 'too_small') return [{ path, message, fix: `Use at least ${issue.minimum}.` }]
  if (issue.code === 'too_big') return [{ path, message, fix: `Use at most ${issue.maximum}.` }]
  return [{ path, message, fix: needed[String(issue.path.findLast(isName))] ?? issue.message }]
}

const isName = (key: PropertyKey) => typeof key === 'string'

/** Same letters but for case, or up to two edits apart if long enough to tell. */
function isClose(a: string, b: string): boolean {
  if (a.length < 4) return a.toLowerCase() === b.toLowerCase()
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1]!.toLowerCase() === b[j - 1]!.toLowerCase()
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (same ? 0 : 1)))
    }
    row = next
  }
  return row.at(-1)! <= 2
}

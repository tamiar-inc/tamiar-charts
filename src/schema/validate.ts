import type * as z from 'zod'
import { parseDate } from '../core/date.ts'
import type { Issue } from '../core/issue.ts'
import { type Props, readNumber, readSeries, type SeriesOptions } from '../core/read.ts'
import { chartSchema, type ChartSpec, type ChartType, specSchemas } from './specs.ts'

export type Validation = { ok: true; spec: ChartSpec } | { ok: false; errors: Issue[] }

/** Checks a spec from outside, e.g. written by a model. Optional props may be null. */
export function validate(input: unknown): Validation {
  const given = withoutNulls(input)
  const result = chartSchema.safeParse(given)
  if (!result.success) {
    const type = (given as { type?: unknown } | null)?.type
    const known = typeof type === 'string' && type in specSchemas ? (type as ChartType) : null
    return {
      ok: false,
      errors: result.error.issues.flatMap((issue) => explain(issue, given, known)),
    }
  }
  const spec = result.data
  const errors =
    spec.type === 'number'
      ? [...readNumber(spec).issues, ...sameLength('trend', spec.trend, spec.x && spec.x.length)]
      : checkExact(spec)
  return errors.length > 0 ? { ok: false, errors } : { ok: true, spec }
}

/** Models write null for props they leave out; only the value of a number may be null. */
function withoutNulls(input: unknown, top = true): unknown {
  if (Array.isArray(input)) return input.map((item) => withoutNulls(item, false))
  if (typeof input !== 'object' || input === null) return input
  return Object.fromEntries(
    Object.entries(input)
      .filter(([key, value]) => value !== null || (top && key === 'value'))
      .map(([key, value]) => [key, withoutNulls(value, false)]),
  )
}

function sameLength(path: string, values: unknown[] | undefined, expected?: number): Issue[] {
  if (!values || expected === undefined || values.length === expected) return []
  return [
    {
      path,
      message: `${path} has ${values.length} values but x has ${expected}`,
      fix: 'Give one value per x, and null where there is no data.',
    },
  ]
}

/** What a chart still draws, with a note, but a finished spec should not have. */
function checkExact(spec: Exclude<ChartSpec, { type: 'number' }>): Issue[] {
  const { options, issues } = readSeries(spec.type, spec as Props)
  const names = options.series.map((item) => item.name)
  return [
    ...issues,
    ...spec.series.flatMap(({ values, previous }, index) => [
      ...sameLength(`series[${index}].values`, values, spec.x.length),
      ...sameLength(`series[${index}].previous`, previous, spec.x.length),
    ]),
    ...oddDates(options),
    ...Object.keys(options.colors)
      .filter((name) => !names.includes(name))
      .map((name) => ({
        path: `colors.${name}`,
        message: `No series is named "${name}"`,
        fix: `Use one of ${names.map((other) => `"${other}"`).join(', ')}, or remove it.`,
      })),
    ...(options.incomplete > spec.x.length
      ? [
          {
            path: 'incomplete',
            message: `incomplete is ${options.incomplete} but x has ${spec.x.length} values`,
            fix: 'Use how many of the last x have not ended yet.',
          },
        ]
      : []),
  ]
}

/** One wrong date would turn a time axis into categories. */
function oddDates({ x }: SeriesOptions): Issue[] {
  const odd = x.flatMap((value, index) =>
    typeof value === 'string' && parseDate(value) ? [] : [index],
  )
  if (odd.length === 0 || odd.length >= x.length / 2) return []
  return odd.map((index) => ({
    path: `x[${index}]`,
    message: `x[${index}] is ${JSON.stringify(x[index])}, which is not a date like the others`,
    fix: 'Use an ISO date such as 2026-01-31.',
  }))
}

const pathOf = (path: readonly PropertyKey[]): string =>
  path.reduce<string>(
    (text, key) =>
      typeof key === 'number' ? `${text}[${key}]` : `${text}${text && '.'}${String(key)}`,
    '',
  )

function explain(issue: z.core.$ZodIssue, input: unknown, type: ChartType | null): Issue[] {
  const path = pathOf(issue.path)
  const value = issue.path.reduce<unknown>(
    (parent, key) => (parent as Record<PropertyKey, unknown> | null | undefined)?.[key],
    input,
  )
  const name = path || 'The spec'
  const found = value === undefined ? 'missing' : (JSON.stringify(value)?.slice(0, 60) ?? 'invalid')
  const message = `${name} is ${found}`

  if (issue.path[0] === 'colors') return [{ path, message, fix: unionFix(issue.path) }]
  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.map((key) => {
        const known = issue.path.length === 0 && type ? Object.keys(specSchemas[type].shape) : []
        const close = known.find((other) => isClose(key, other))
        return {
          path: pathOf([...issue.path, key]),
          message: `${key} is not a prop${issue.path.length === 0 && type ? ` of ${type}` : ` of ${name}`}`,
          fix: close ? `Did you mean ${close}?` : 'Remove it.',
        }
      })
    case 'invalid_union':
      if (issue.path.at(-1) === 'type') {
        const types = Object.keys(specSchemas)
        const close = types.find((other) => typeof value === 'string' && value.includes(other))
        return [
          {
            path,
            message,
            fix: `Use one of ${types.join(', ')}${close ? `, probably ${close}` : ''}.`,
          },
        ]
      }
      return [{ path, message, fix: unionFix(issue.path) }]
    case 'invalid_type':
      return [{ path, message, fix: typeFix(issue.expected, value, issue.path) }]
    case 'too_small':
      return [{ path, message, fix: `Use at least ${issue.minimum}.` }]
    case 'too_big':
      return [{ path, message, fix: `Use at most ${issue.maximum}.` }]
    default:
      return [{ path, message, fix: unionFix(issue.path) }]
  }
}

function unionFix(path: readonly PropertyKey[]): string {
  switch (path[0]) {
    case 'format':
    case 'xFormat':
      return `Use number, compact, percent, duration, currency:USD (any ISO 4217 code)${path[0] === 'xFormat' ? ' or date' : ''}.`
    case 'colors':
      return 'Use {"series name": color} with a palette color 1 to 8 or a CSS color.'
    default:
      return 'Use a string or a number.'
  }
}

const articles: Record<string, string> = {
  array: 'an array',
  object: 'an object',
  int: 'a whole number',
  record: 'an object',
}

function typeFix(expected: string, value: unknown, path: readonly PropertyKey[]): string {
  if (expected === 'number') {
    const parsed = typeof value === 'string' ? Number(value) : Number.NaN
    if (Number.isFinite(parsed) && value !== '')
      return `Write the number without quotes: ${parsed}.`
    const nullable = path.includes('values') || path.includes('previous') || path[0] === 'trend'
    return nullable ? 'Use a number, or null where there is no data.' : 'Use a number.'
  }
  if (path.length === 0) return 'Pass an object such as {"type": "line", "x": [], "series": []}.'
  return `Use ${articles[expected] ?? `a ${expected}`}.`
}

/** Same letters but for case, or one or two edits apart. */
function isClose(a: string, b: string): boolean {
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

import { expect, test } from 'bun:test'
import { parsePartialJson } from '../demo/partial-json.ts'
import { stories } from '../demo/stories.ts'
import {
  type Props,
  readNumber,
  readSeries,
  type SeriesOptions,
  type SeriesType,
} from '../src/core/read.ts'
import { readers } from '../src/core/readers.ts'
import { createSeriesModel } from '../src/core/series.ts'
import { defaultText } from '../src/core/text.ts'
import { trimPartialSpec } from '../src/core/trim-partial-spec.ts'
import type { ChartSpec, ChartType } from '../src/schema/index.ts'

/** What is certain after every character of a spec, without repetitions. */
export function* prefixes(spec: object): Generator<Props> {
  const json = JSON.stringify(spec)
  // A long text says the same again and again.
  const step = json.length > 2500 ? Math.ceil(json.length / 300) : 1
  let before = ''
  for (let end = 1; end < json.length; end += step) {
    const props = trimPartialSpec(parsePartialJson(json.slice(0, end)) ?? {}) as Props
    const now = JSON.stringify(props)
    if (now !== before) yield props
    before = now
  }
}

const texts =
  /^(title|description|footnote|name|label|sublabel|xLabel|yLabel|sizeLabel|compareLabel)$/

/** Whether every value is in the final spec, at the same place. */
function isPartOf(part: unknown, whole: unknown, key = ''): boolean {
  if (typeof part === 'string' && texts.test(key)) return String(whole).startsWith(part)
  if (typeof part !== 'object' || part === null) return part === whole
  if (Array.isArray(part) !== Array.isArray(whole)) return false
  // The keys of colors are names of series, which can also be `title`.
  return Object.entries(part).every(([name, value]) =>
    isPartOf(value, (whole as Record<string, unknown>)[name], key === 'colors' ? '' : name),
  )
}

const specs = Object.values(stories)
  .flat()
  .filter(({ name }) => name !== 'invalid')
  .map(({ name, chart }) => ({ name: `${chart.type}: ${name}`, spec: chart as ChartSpec }))

test('no prefix of a spec has a value that is not in it', () => {
  const first = specs[0]!.spec
  const more = {
    colors: { 2024: '#1971ad', title: '#1971ad', Pro: 3 },
    incomplete: 12,
    references: [
      { label: 'Goal', value: -50_000 },
      { label: 'Release', x: '2026-01-02' },
    ],
    height: 420,
  }
  const wholes = [...specs.map(({ spec }) => spec), { ...more, ...first }, { ...first, ...more }]
  for (const whole of wholes) {
    for (const part of prefixes(whole)) {
      if (!isPartOf(part, whole)) expect(part).toEqual(whole)
    }
  }
})

test('props of the host may stand before or after a partial spec', () => {
  for (const { name, spec } of specs) {
    const final = new Set(cells(spec.type, spec))
    for (const part of prefixes(spec)) {
      for (const props of [
        { loading: true, ...part },
        { ...part, loading: true },
      ]) {
        const unknown = cells(spec.type, props, true).filter((cell) => !final.has(cell))
        expect(unknown, `${name}: ${JSON.stringify(part)}`).toEqual([])
      }
    }
  }
})

/** Every value a chart draws, with its x and series. */
function cells(type: ChartType, props: Props, loading = false): string[] {
  const list = (name: string, values: readonly unknown[], x?: readonly unknown[]) =>
    values.flatMap((value, index) =>
      value == null ? [] : [`${name} ${x?.[index] ?? index}: ${value}`],
    )
  if (type === 'kpi') {
    const { value, previous, trend, x } = readNumber(props, loading).options
    return [...list('value', [value, previous]), ...list('trend', trend), ...list('x', x)]
  }
  const options = readers[type](props, loading).options
  if (!('stacked' in options)) return leaves(Object.values(options).filter(Array.isArray), type)
  const { x, series } = createSeriesModel(options as SeriesOptions, 'en-US', defaultText, loading)
  return series.flatMap(({ name, values, previous }, order) => {
    // Its series have an order of their own.
    const key = type === 'lifecycle-bar' ? name : order
    return [...list(`series ${key}`, values, x), ...list(`previous ${key}`, previous ?? [], x)]
  })
}

/** Every number in lists and objects, with its path. */
function leaves(value: unknown, path: string): string[] {
  if (typeof value === 'number') return [`${path}: ${value}`]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, item]) => leaves(item, `${path}.${key}`))
}

test('no prefix of a valid spec has an issue', () => {
  const more = {
    type: 'slope',
    series: ['Pro', 'Pro Plus'].map((name) => ({ values: [1, 2], name })),
    references: [
      { value: 1, label: 'Goal' },
      { x: 'b', label: 'Release' },
    ],
    colors: { Pro: 1 },
    x: ['a', 'b'],
  } as ChartSpec
  for (const spec of [...specs.map((item) => item.spec), more]) {
    for (const part of prefixes(spec)) {
      expect(readers[spec.type](part, true).issues, JSON.stringify(part)).toEqual([])
    }
  }
})

const data = { x: ['2026-01-01', '2026-01-02'], series: [{ name: 's', values: [1, 2] }] }

test.each<[string, SeriesType, Props]>([
  ['no x', 'line', { series: data.series }],
  ['no name', 'line', { ...data, series: [{ values: [1] }] }],
  ['the start of a name', 'line', { ...data, series: [{ name: 'Pro' }, { name: 'Pro' }] }],
  ['one x of a slope', 'slope', { x: ['a'] }],
  ['a reference without a place', 'line', { ...data, references: [{ label: 'Goal' }] }],
  ['a reference without a label', 'line', { ...data, references: [{ value: 1 }] }],
  ['a reference to a later x', 'line', { ...data, references: [{ label: 'A', x: '2026-02-01' }] }],
])('%s is no issue while it can still arrive', (_, type, props) => {
  expect(readSeries(type, props, true).issues).toEqual([])
  expect(readSeries(type, props).issues).toHaveLength(1)
})

test.each<[string, SeriesType, Props]>([
  ['a number as text', 'line', { ...data, series: [{ name: 's', values: ['10', 2] }] }],
  ['a date twice', 'line', { ...data, x: ['2026-01-01', '2026-01-01'] }],
  ['a wrong format', 'line', { ...data, format: 'usd' }],
  ['a name that is no text', 'line', { ...data, series: [{ name: 1, values: [1] }] }],
  [
    'two series of one name',
    'line',
    { ...data, series: [data.series[0], { name: 's', values: [] }] },
  ],
  ['three x of a slope', 'slope', { ...data, x: ['a', 'b', 'c'] }],
  [
    'a reference to two places',
    'line',
    { ...data, references: [{ label: 'A', value: 1, x: 'b' }] },
  ],
  [
    'a negative part of a stacked area',
    'area',
    { ...data, stacked: true, series: [{ name: 's', values: [1, -2] }] },
  ],
  [
    'a comparison in a stack',
    'bar',
    { ...data, stacked: true, series: [{ name: 's', values: [1], previous: [1] }] },
  ],
])('%s is an issue at once', (_, type, props) => {
  const { issues } = readSeries(type, props, true)
  expect(issues).toHaveLength(1)
  expect(issues).toEqual(readSeries(type, props).issues)
})

test('the end of a spec waits until something follows', () => {
  const after = (json: string) => trimPartialSpec(parsePartialJson(json))
  expect(after('{"value":12')).toEqual({})
  expect(after('{"value":1200,"previous":4')).toEqual({ value: 1200 })
  expect(after('{"value":null')).toEqual({ value: null })
  expect(after('{"title":"Mon')).toEqual({ title: 'Mon' })
  expect(after('{"x":["2026-01","2026-0')).toEqual({ x: ['2026-01'] })
  expect(after('{"series":[{"name":"s","values":[1,null')).toEqual({
    series: [{ name: 's', values: [1, null] }],
  })
  expect(after('')).toBeUndefined()
})

test('the kind of x does not change while its last value arrives', () => {
  const x = ['2026-01-01', '2026-01-02', '2026-01-03']
  for (const props of prefixes({ x, series: [{ name: 's', values: [1, 2, 3] }] })) {
    const { options } = readSeries('line', props, true)
    expect(options.x).toEqual(x.slice(0, options.x.length))
  }
})

test('an arriving x does not take away a finished trend', () => {
  const trend = [31_000, 32_500, 48_200]
  const spec = { value: 48_200, trend, x: ['2026-01', '2026-02', '2026-03'] }
  const read = [...prefixes(spec)].map((props) => readNumber(props, true).options)
  const drawn = read.filter((options) => options.trend.length === 3)
  expect(drawn.length).toBeGreaterThan(1)
  for (const options of drawn) expect(options.x).toEqual([])
  expect(readNumber(spec, true).options.x).toEqual(spec.x)
})

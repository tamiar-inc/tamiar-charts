import { expect, test } from 'vitest'
import { parsePartialJson } from '../demo/partial-json.ts'
import { stories } from '../demo/stories.ts'
import { type Props, readNumber, readSeries } from '../src/core/read.ts'
import { createSeriesModel } from '../src/core/series.ts'
import { defaultText } from '../src/core/text.ts'
import { trimPartialSpec } from '../src/core/trim-partial-spec.ts'
import type { ChartSpec, ChartType } from '../src/schema/index.ts'

/** What is certain after every character of a spec, without repetitions. */
export function* prefixes(spec: object): Generator<Props> {
  const json = JSON.stringify(spec)
  let before = ''
  for (let end = 1; end < json.length; end++) {
    const props = trimPartialSpec(parsePartialJson(json.slice(0, end)) ?? {}) as Props
    const now = JSON.stringify(props)
    if (now !== before) yield props
    before = now
  }
}

const texts = /^(title|description|footnote|name|label|xLabel|yLabel|compareLabel)$/

/** Whether every value is in the final spec, at the same place. */
function isPartOf(part: unknown, whole: unknown, key = ''): boolean {
  if (typeof part === 'string' && texts.test(key)) return String(whole).startsWith(part)
  if (typeof part !== 'object' || part === null) return part === whole
  if (Array.isArray(part) !== Array.isArray(whole)) return false
  return Object.entries(part).every(([name, value]) =>
    isPartOf(value, (whole as Record<string, unknown>)[name], name),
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
  if (type === 'number') {
    const { value, previous, trend, x } = readNumber(props, loading).options
    return [...list('value', [value, previous]), ...list('trend', trend), ...list('x', x)]
  }
  const { options } = readSeries(type, props, loading)
  const { x, series } = createSeriesModel(options, 'en-US', defaultText, loading)
  return series.flatMap(({ values, previous }, order) => [
    ...list(`series ${order}`, values, x),
    ...list(`previous ${order}`, previous ?? [], x),
  ])
}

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

import { expect, test } from 'vitest'
import { parsePartialJson } from '../demo/partial-json.ts'
import { stories } from '../demo/stories.ts'
import { describeMark, tabulate } from '../src/core/describe.ts'
import { findMark, markBox } from '../src/core/geometry.ts'
import { barSlots, layoutSeries, spread } from '../src/core/layout.ts'
import { readNumber, readSeries, type SeriesType } from '../src/core/read.ts'
import { createSeriesModel } from '../src/core/series.ts'
import { defaultText } from '../src/core/text.ts'
import { resolveX } from '../src/core/x.ts'

const measure = (text: string) => text.length * 6

function draw(type: SeriesType, props: object, width = 600, height = 300) {
  const { options, issues } = readSeries(type, props as Record<string, unknown>)
  expect(issues).toEqual([])
  const model = createSeriesModel(options, 'en-US', defaultText, false)
  return { model, layout: layoutSeries(model, width, height, measure, 'en-US') }
}

test('dates are put in order together with their values', () => {
  const { model } = draw('line', {
    x: ['2026-01-03', '2026-01-01', '2026-01-02'],
    series: [{ name: 'a', values: [3, 1, 2], previous: [30, 10, 20] }],
  })
  expect(model.x).toEqual(['2026-01-01', '2026-01-02', '2026-01-03'])
  expect(model.series[0]).toMatchObject({ values: [1, 2, 3], previous: [10, 20, 30] })
})

test('a line keeps the distance between dates, null is a gap', () => {
  const { model, layout } = draw('line', {
    x: ['2026-01-01', '2026-01-02', '2026-01-11'],
    series: [{ name: 'a', values: [1, null, 0] }],
  })
  const [first, second, third] = layout.at as [number, number, number]
  expect((third - first) / (second - first)).toBeCloseTo(10)
  expect(markBox(model, layout, 0, 1)).toBeNull()
  expect(markBox(model, layout, 0, 2)).not.toBeNull()
})

test('bars are as long as their values and start at zero', () => {
  for (const horizontal of [false, true]) {
    const { model, layout } = draw('bar', {
      x: ['a', 'b', 'c', 'd'],
      series: [{ name: 's', values: [100, 50, -25, 0] }],
      horizontal,
    })
    const long = [0, 1, 2, 3].map((index) => {
      const box = markBox(model, layout, 0, index)!
      return horizontal ? box.width : box.height
    })
    expect(long[0]! / long[1]!).toBeCloseTo(2)
    expect(long[0]! / long[2]!).toBeCloseTo(4)
    expect(long[3]).toBe(0)
  }
})

test('stacks go up and down from zero and add up', () => {
  const { model } = draw('bar', {
    stacked: true,
    x: ['a', 'b'],
    series: [
      { name: 'new', values: [5, null] },
      { name: 'churn', values: [-2, -1] },
      { name: 'more', values: [3, 4] },
    ],
  })
  expect(model.series.map((item) => item.spans)).toEqual([
    [[0, 5], null],
    [
      [0, -2],
      [0, -1],
    ],
    [
      [5, 8],
      [0, 4],
    ],
  ])
  expect(model.totals).toEqual([6, 3])
  expect(model.notes).toEqual([defaultText.missingInTotal])
})

test('a running total does not fill gaps', () => {
  const { model } = draw('line', {
    cumulative: true,
    x: ['a', 'b', 'c', 'd'],
    series: [{ name: 's', values: [1, null, 2, null] }],
  })
  expect(model.series[0]!.values).toEqual([1, null, 3, null])
  expect(model.notes).toEqual([defaultText.missingInTotal])
})

test('missing periods leave a slot between bars', () => {
  const slots = (x: string[]) => barSlots(resolveX('bar', x))
  expect(slots(['2026-01-01', '2026-01-02', '2026-01-04'])).toEqual({ slots: [0, 1, 3], count: 4 })
  expect(slots(['2026-01', '2026-02', '2026-04'])).toEqual({ slots: [0, 1, 3], count: 4 })
  expect(slots(['2025-01-01', '2025-04-01', '2025-07-01'])).toEqual({ slots: [0, 1, 2], count: 3 })
  expect(slots(['2026-01-01', '2026-01-08', '2026-01-15'])).toEqual({ slots: [0, 1, 2], count: 3 })
  expect(slots(['2026-01-31', '2026-02-28', '2026-04-30'])).toEqual({ slots: [0, 1, 3], count: 4 })
  expect(slots(['2026-01-31', '2026-02-28', '2026-04-29'])).toEqual({ slots: [0, 1, 2], count: 3 })
  // Irregular dates fall back to one slot each.
  expect(slots(['2026-01-01', '2026-01-02', '2026-09-17'])).toEqual({ slots: [0, 1, 2], count: 3 })
})

test('pinned palette colors are not given twice', () => {
  const { model } = draw('line', {
    x: ['a'],
    series: ['w', 'x', 'y', 'z'].map((name) => ({ name, values: [1] })),
    colors: { x: 1, z: '#639', y: 'var(--brand)' },
  })
  expect(model.series.map((item) => item.color)).toEqual([
    'var(--tc-c2)',
    'var(--tc-c1)',
    'var(--brand, currentColor)',
    '#639',
  ])
})

test('the ninth series is neutral, not a repeated color', () => {
  const { model } = draw('line', {
    x: ['a'],
    series: Array.from({ length: 10 }, (_, index) => ({ name: `${index}`, values: [1] })),
  })
  expect(new Set(model.series.slice(0, 8).map((item) => item.color)).size).toBe(8)
  expect(model.series[8]!.color).toBe('var(--tc-c-other)')
})

test('finds the mark under the pointer', () => {
  const { model, layout } = draw('bar', {
    stacked: true,
    x: ['a', 'b'],
    series: [
      { name: 'low', values: [5, 5] },
      { name: 'high', values: [5, 5] },
    ],
  })
  for (const series of [0, 1]) {
    for (const index of [0, 1]) {
      const box = markBox(model, layout, series, index)!
      expect(findMark(model, layout, box.x + box.width / 2, box.y + box.height / 2)).toEqual({
        index,
        series,
      })
    }
  }
})

test('the tooltip compares, but not an unfinished period', () => {
  const { model } = draw('line', {
    x: ['2026-01', '2026-02'],
    series: [{ name: 'Revenue', values: [110, 20], previous: [100, 100] }],
    compareLabel: 'Last year',
    incomplete: 1,
  })
  const describe = (index: number) =>
    describeMark(model, { index, series: 0 }, 'en-US', defaultText)
  expect(describe(0)).toMatchObject({
    title: 'Jan 2026',
    rows: [
      { name: 'Revenue', value: '110', change: '+10%' },
      { name: 'Last year', value: '100' },
    ],
  })
  expect(describe(1).note).toBe('Incomplete')
  expect(describe(1).rows[0]).not.toHaveProperty('change')
})

test('the table has every value', () => {
  const { model } = draw('bar', {
    stacked: true,
    x: ['a', 'b'],
    series: [
      { name: 's', values: [1, null] },
      { name: 't', values: [2, 3] },
    ],
  })
  expect(tabulate(model, defaultText)).toEqual({
    columns: ['', 's', 't', 'Total'],
    rows: [
      ['a', '1', '2', '3'],
      ['b', '–', '3', '3'],
    ],
  })
})

test('references without room move to the notes instead of overlapping', () => {
  const { layout } = draw(
    'line',
    {
      x: ['a', 'b'],
      series: [{ name: 's', values: [0, 100] }],
      references: ['First goal', 'Second goal', 'Third goal', 'Fourth goal'].map(
        (label, index) => ({ label, value: 50 + index }),
      ),
    },
    280,
  )
  const placed = layout.references.filter((reference) => reference.text)
  expect(placed.length).toBeGreaterThan(0)
  expect(placed.length).toBeLessThan(4)
})

test('spread keeps labels apart and inside', () => {
  expect(spread([10, 50, 90], 14, 0, 100)).toEqual([10, 50, 90])
  const placed = spread([99, 98, 97, 5], 14, 0, 100)
  const sorted = placed.toSorted((a, b) => a - b)
  sorted.forEach((value, index) => {
    if (index > 0) expect(value - sorted[index - 1]!).toBeGreaterThanOrEqual(14)
  })
  expect(Math.max(...placed)).toBeLessThanOrEqual(100)
})

test('prefixes of every story can be laid out', () => {
  for (const type of ['line', 'area', 'bar', 'slope'] as const) {
    for (const { name, chart } of stories[type]) {
      const json = JSON.stringify(chart)
      const step = Math.ceil(json.length / 40)
      for (let end = 1; end <= json.length; end += step) {
        const props = (parsePartialJson(json.slice(0, end)) ?? {}) as Record<string, unknown>
        const { options } = readSeries(type, props, true)
        const model = createSeriesModel(options, 'en-US', defaultText, true)
        const layout = layoutSeries(model, 280, 200, measure, 'en-US')
        const places = [...layout.at, ...layout.valueTicks, ...layout.xTicks].map((place) =>
          typeof place === 'number' ? place : place.center,
        )
        expect(places.every(Number.isFinite), `${type} ${name}: ${json.slice(0, end)}`).toBe(true)
      }
    }
  }
})

test('a goal label stays clear of the values on the bars', () => {
  const { layout } = draw(
    'bar',
    {
      x: Array.from({ length: 12 }, (_, index) => `${index}`),
      series: [{ name: 's', values: [10, 20, 30, 40, 50, 60, 70, 80, 85, 90, 95, 98] }],
      references: [{ label: 'Goal', value: 100 }],
    },
    540,
  )
  expect(layout.dataLabels).toHaveLength(12)
  const { text, label } = layout.references[0]!
  for (const value of layout.dataLabels) {
    const half = measure(value.label) / 2
    const apart =
      !text ||
      Math.abs(value.y - text.y) >= 14 ||
      text.x <= value.x - half ||
      text.x - measure(label) >= value.x + half
    expect(apart, value.label).toBe(true)
  }
})

test('ticks of a numeric x are exact', () => {
  const { layout } = draw('line', {
    x: [3600, 3630, 3700],
    xFormat: 'duration',
    series: [{ name: 's', values: [1, 2, 3] }],
  })
  const labels = layout.xTicks.map((tick) => tick.label)
  expect(labels.length).toBeGreaterThan(2)
  expect(new Set(labels).size).toBe(labels.length)
})

test('a truncated axis is torn at the end closer to zero', () => {
  const tear = (values: number[]) => {
    const { layout } = draw('line', { x: ['a', 'b'], series: [{ name: 's', values }] })
    return { ...layout.tear, top: layout.tear?.at === layout.plot.y }
  }
  expect(tear([97, 99])).toMatchObject({ label: '97', below: true, top: false })
  expect(tear([-99, -97])).toMatchObject({ label: '-97', below: false, top: true })
})

test('the kind of x does not change while its last value arrives', () => {
  const x = ['2026-01-01', '2026-01-02', '2026-01-03']
  const json = JSON.stringify({ series: [{ name: 's', values: [1, 2, 3] }], x })
  for (let end = json.indexOf('2026-01-02'); end <= json.length; end++) {
    const props = parsePartialJson(json.slice(0, end)) as Record<string, unknown>
    const { options } = readSeries('line', props, true)
    expect(x.slice(0, options.x.length), json.slice(0, end)).toEqual(options.x)
  }
})

/** Every prefix of a spec, one character at a time, as a parser gives it. */
const prefixes = (spec: object): Record<string, unknown>[] => {
  const json = JSON.stringify(spec)
  return Array.from(
    json,
    (_, end) => (parsePartialJson(json.slice(0, end + 1)) ?? {}) as Record<string, unknown>,
  )
}

test('no prefix of a spec shows a value that is not in it', () => {
  const data = {
    x: ['2026-01-01', '2026-01-02'],
    series: [
      { name: 'Pro', values: [900, 882], previous: [810, 795] },
      { name: 'Team', values: [410, 1200] },
    ],
  }
  const rest = {
    height: 420,
    incomplete: 12,
    references: [
      { label: 'Goal', value: 50_000 },
      { label: 'Release', x: '2026-01-02' },
    ],
  }
  const { series, x } = data
  for (const spec of [
    { ...data, ...rest },
    { ...rest, ...data },
    { series, x, ...rest },
  ]) {
    for (const props of prefixes(spec)) {
      const { options } = readSeries('line', props, true)
      const at = JSON.stringify(props)
      expect(options.x, at).toEqual(x.slice(0, options.x.length))
      options.series.forEach(({ values, previous }, index) => {
        const final = series[index]!
        expect(values, at).toEqual(final.values.slice(0, values.length))
        if (previous) expect(previous, at).toEqual(final.previous!.slice(0, previous.length))
      })
      expect([undefined, 420], at).toContain(options.frame.height)
      expect([0, 12], at).toContain(options.incomplete)
      expect(options.references, at).toEqual(rest.references.slice(0, options.references.length))
    }
  }
})

test('only the end of the last prop waits, and not if the chart had it before', () => {
  const x = ['a', 'b']
  const values = (props: object, settled?: object) =>
    readSeries(
      'line',
      { x, ...props },
      true,
      settled as Record<string, unknown>,
    ).options.series.map((item) => item.values)
  const series = [
    { name: 's', values: [1, 2] },
    { name: 't', values: [3, 4] },
  ]
  expect(values({ series })).toEqual([[1, 2], [3]])
  expect(values({ series, legend: true })).toEqual([
    [1, 2],
    [3, 4],
  ])
  expect(values({ series }, { series: structuredClone(series) })).toEqual([
    [1, 2],
    [3, 4],
  ])
  expect(values({ series: [{ name: 's', values: [1, null] }] })).toEqual([[1, null]])
})

test('an arriving x does not take away a finished trend', () => {
  const trend = [31_000, 32_500, 48_200]
  const spec = { value: 48_200, trend, x: ['2026-01', '2026-02', '2026-03'] }
  const read = prefixes(spec).map((props) => readNumber(props, true).options)
  const drawn = read.filter((options) => options.trend.length > 0)
  expect(drawn.length).toBeGreaterThan(30)
  for (const options of drawn) {
    expect(options.trend).toEqual(trend.slice(0, options.trend.length))
    expect(options.x).toEqual([])
  }
  expect(readNumber(spec).options.x).toEqual(spec.x)
  expect(readNumber({ ...spec, footnote: 'B' }, true).options.x).toEqual(spec.x)
})

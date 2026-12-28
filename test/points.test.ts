import { expect, test } from 'bun:test'
import { bell, random } from '../demo/story.ts'
import { boxplot } from '../src/charts/boxplot-chart.ts'
import { histogram } from '../src/charts/histogram-chart.ts'
import { scatter } from '../src/charts/scatter-chart.ts'
import { CUT_OUT } from '../src/core/marks.ts'
import { validate } from '../src/schema/index.ts'
import { context, draw, only } from './draw.ts'

const points = [
  { x: 30, y: 1, size: 100, label: 'late' },
  { x: 10, y: 2, size: 25 },
  { x: 20, y: 3, size: 0 },
]

test('points stand at both of their numbers, and keys walk them from left to right', () => {
  const { model, drawing } = draw(scatter, { series: [{ name: 's', points }] })
  const places = [0, 1, 2].map((index) => drawing.anchor({ index, series: 0 }))
  expect(places[1]!.x - places[0]!.x).toBeCloseTo(places[2]!.x - places[1]!.x)
  expect(places[0]!.y - places[1]!.y).toBeCloseTo(places[2]!.y - places[0]!.y - 0, 5)
  places.forEach(({ x, y }, index) => {
    expect(drawing.find(x, y)).toEqual({ index, series: 0 })
  })
  expect(drawing.move({ index: 0, series: 0 }, 'ArrowRight')).toEqual({ index: 1, series: 0 })
  expect(model.select({ index: 2, series: 0 })).toEqual({ series: 's', ...points[0] })
  expect(model.describe({ index: 2, series: 0 })).toMatchObject({ title: 'late' })
})

test('the area of a point is true to its size, and small ones lie on top', () => {
  const { drawing } = draw(scatter, { series: [{ name: 's', points }] })
  const [mark] = only(drawing.marks, 'points')
  const [large, small] = mark!.scale
  expect((large! / small!) ** 2).toBeCloseTo(4)
  expect(mark!.scale).toEqual(mark!.scale.toSorted((a, b) => b - a))
})

test('a point without a size is hollow, and not one of size 0', () => {
  const some = [...points, { x: 40, y: 2 }]
  const { model, drawing } = draw(scatter, { series: [{ name: 's', points: some }] })
  const [sized, hollow] = only(drawing.marks, 'points')
  expect([sized!.x.length, hollow!.x.length]).toEqual([3, 1])
  expect(hollow).toMatchObject({ fill: CUT_OUT, stroke: 'var(--tc-c1)', scale: [1] })
  // Radius 2.5, which can be seen.
  expect(sized!.scale.at(-1)).toBe(2.5 / 4)
  expect(model.notes).toContain('Of hollow points, the Size is not known.')
  expect(model.describe({ index: 3, series: 0 })!.rows.at(-1)).toEqual({
    name: 'Size',
    value: 'No data',
  })
  expect(draw(scatter, { series: [{ name: 's', points }] }).model.notes).toHaveLength(1)
})

test('a dense cloud is thinned, but nothing that stands alone is missing', () => {
  const next = random(5)
  const cloud = Array.from({ length: 20_000 }, () => ({ x: bell(next), y: bell(next) }))
  cloud.push({ x: 2, y: 3 })
  const { model, drawing } = draw(scatter, { series: [{ name: 's', points: cloud }] })
  const [mark] = only(drawing.marks, 'points')
  expect(mark!.x.length).toBeLessThan(15_000)
  const kept = new Set(
    mark!.x.map((x, index) => `${Math.floor(x / 2)} ${Math.floor(mark!.y[index]! / 2)}`),
  )
  model.series[0]!.points.forEach((_, index) => {
    const { x, y } = drawing.anchor({ index, series: 0 })
    expect(kept.has(`${Math.floor(x / 2)} ${Math.floor(y / 2)}`)).toBe(true)
  })
  expect(model.table().rows).toHaveLength(20_001)
})

const quartiles = { min: 1, q1: 2, median: 3, q3: 5, max: 9 }

test('a box lies between its quartiles, and outliers are drawn and counted', () => {
  const { model, drawing } = draw(boxplot, {
    boxes: [{ label: 'a', ...quartiles, mean: 4, outliers: [12, -3] }],
  })
  const value = (number: number) => {
    const ticks = drawing.axes!.valueTicks
    const [low, high] = [ticks[0]!, ticks.at(-1)!]
    const [from, to] = [Number(low.label), Number(high.label)]
    return low.at + ((number - from) / (to - from)) * (high.at - low.at)
  }
  const filled = only(drawing.marks, 'box').find(({ opacity }) => opacity === 0.25)!
  expect(filled.y).toBeCloseTo(value(5))
  expect(filled.y + filled.height).toBeCloseTo(value(2))
  const [outliers] = only(drawing.marks, 'points')
  expect(outliers!.y.map(Math.round)).toEqual([12, -3].map(value).map(Math.round))
  expect(model.describe({ index: 0, series: 0 })!.rows.at(-1)).toEqual({
    name: 'Outliers',
    value: '2',
  })
  expect(model.table().rows[0]!.at(-1)).toBe('12; -3')
})

test('a missing month leaves its place between boxes', () => {
  const boxes = ['2026-01', '2026-02', '2026-04'].map((label) => ({ label, ...quartiles }))
  const { drawing } = draw(boxplot, { boxes })
  const at = [0, 1, 2].map((index) => drawing.anchor({ index, series: 0 }).x)
  expect(at[2]! - at[1]!).toBeCloseTo(2 * (at[1]! - at[0]!))
})

test('the pointer finds the nearest of many boxes', () => {
  const boxes = Array.from({ length: 150_000 }, (_, index) => ({ label: `${index}`, ...quartiles }))
  const { drawing } = draw(boxplot, { boxes })
  expect(drawing.find(0, 100)).toEqual({ index: 0, series: 0 })
  expect(drawing.find(600, 100)).toEqual({ index: 149_999, series: 0 })
})

test('boxes of dates are put in order', () => {
  const boxes = ['2026-03', '2026-01', '2026-02'].map((label) => ({ label, ...quartiles }))
  const { model, drawing } = draw(boxplot, { boxes })
  expect([0, 1, 2].map((index) => model.select({ index, series: 0 }).label)).toEqual([
    '2026-01',
    '2026-02',
    '2026-03',
  ])
  const at = [0, 1, 2].map((index) => drawing.anchor({ index, series: 0 }).x)
  expect(at).toEqual(at.toSorted((a, b) => a - b))
  expect(at[2]).toBeLessThan(600)
})

test('the area of a bin is true to its count, whatever its width', () => {
  const bins = [
    { from: 0, to: 10, count: 20 },
    { from: 10, to: 40, count: 30 },
    { from: 50, to: 60, count: 10 },
  ]
  const { model, drawing } = draw(histogram, { bins })
  const areas = only(drawing.marks, 'box')
    .filter(({ fill }) => fill === 'var(--tc-c1)')
    // With the hairlines between them.
    .map(({ width, height }) => (width + 1) * height)
  expect(areas[1]! / areas[0]!).toBeCloseTo(1.5)
  expect(areas[2]! / areas[0]!).toBeCloseTo(0.5)
  expect(model.notes).toEqual(['The bins differ in width, so the height is the count per 10.'])
  expect(model.table().rows[1]).toEqual(['10 – 40', '30', '50%'])
  expect(draw(histogram, { bins: bins.slice(0, 1) }).model.notes).toEqual([])
})

test('many bins are no error', () => {
  const bins = Array.from({ length: 150_000 }, (_, from) => ({ from, to: from + 1, count: from }))
  const { marks } = draw(histogram, { bins }).drawing
  const bars = only(marks, 'box').filter(({ fill }) => fill === 'var(--tc-c1)')
  expect(bars).toHaveLength(150_000)
  expect(bars.at(-1)!.height).toBeGreaterThan(200)
})

test('while data arrives, a reference outside of it waits and is not drawn beside the plot', () => {
  const series = [{ name: 's', points: [10, 20].map((x) => ({ x, y: 1 })) }]
  const bins = [{ from: 10, to: 20, count: 1 }]
  const places = [9, 10, 15, 20, 1000]
  const references = places.map((x) => ({ label: String(x), x }))
  const loading = { ...context, loading: true }
  const drawings = [
    draw(scatter, { series, references }, 400, 300, loading).drawing,
    draw(histogram, { bins, references }, 400, 300, loading).drawing,
  ]
  for (const { references } of drawings) {
    expect(references!.map(({ label }) => label)).toEqual(['10', '15', '20'])
    expect(references!.every(({ at }) => at >= 0 && at <= 400)).toBe(true)
  }
})

test('months differ in width, which is a time and not a date', () => {
  const edges = [0, 1, 2, 3].map((month) => Date.UTC(2026, month, 1))
  const bins = [310, 280, 310].map((count, index) => ({
    from: edges[index]!,
    to: edges[index + 1]!,
    count,
  }))
  const { model } = draw(histogram, { xFormat: 'date', bins })
  expect(model.notes).toEqual(['The bins differ in width, so the height is the count per 28d.'])
})

test.each<[string, object, string, RegExp]>([
  [
    'a point without y',
    { type: 'scatter', series: [{ name: 's', points: [{ x: 1 }] }] },
    'series[0].points[0].y',
    /leave the point out/,
  ],
  [
    'a size below 0',
    { type: 'scatter', series: [{ name: 's', points: [{ x: 1, y: 1, size: -1 }] }] },
    'series[0].points[0].size',
    /0 or more/,
  ],
  [
    'values instead of points',
    { type: 'scatter', series: [{ name: 's', values: [1] }] },
    'series[0].points',
    /\{x, y\}/,
  ],
  [
    'quartiles in the wrong order',
    { type: 'boxplot', boxes: [{ label: 'a', ...quartiles, median: 6 }] },
    'boxes[0].q3',
    /ascend/,
  ],
  [
    'an outlier inside the whiskers',
    { type: 'boxplot', boxes: [{ label: 'a', ...quartiles, outliers: [12, 4] }] },
    'boxes[0].outliers[1]',
    /whiskers/,
  ],
  [
    'a bin that ends before it starts',
    { type: 'histogram', bins: [{ from: 3, to: 3, count: 1 }] },
    'bins[0].to',
    /more than from/,
  ],
  [
    'a reference outside of the bins',
    {
      type: 'histogram',
      bins: [{ from: 0, to: 3, count: 1 }],
      references: [{ label: 'Median', x: 4 }],
    },
    'references[0].x',
    /between/,
  ],
])('explains %s', (_, spec, path, fix) => {
  const result = validate(spec)
  const errors = result.ok ? [] : result.errors
  expect(errors.map((error) => error.path)).toContain(path)
  expect(errors.find((error) => error.path === path)!.fix).toMatch(fix)
})

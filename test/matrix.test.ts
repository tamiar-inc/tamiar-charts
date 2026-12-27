import { expect, test } from 'vitest'
import { heatmap } from '../src/charts/heatmap-chart.tsx'
import { retention } from '../src/charts/retention-chart.tsx'
import { retentionCurve } from '../src/charts/retention-curve-chart.tsx'
import { createFormatter } from '../src/core/format.ts'
import { createShades } from '../src/core/shades.ts'
import { validate } from '../src/schema/index.ts'
import { draw, only } from './draw.ts'

const shades = (values: number[]) => {
  const { of, low, high } = createShades(values, createFormatter('number', 'en-US'))
  return { low, high, looks: values.map((value) => of(value)) }
}

test('shades grow with the values from zero, in two colors around it', () => {
  const { looks, low, high } = shades([0, 50, 100, -100])
  expect([low, high]).toEqual(['-100', '100'])
  const [zero, half, most, least] = looks.map(({ opacity }) => opacity!)
  expect(half).toBeCloseTo((zero! + most!) / 2)
  expect(least).toBe(most)
  expect(looks[3]!.fill).not.toBe(looks[2]!.fill)
})

test('shades of close values far from zero start at the lowest, and the legend says so', () => {
  const { looks, low, high } = shades([97, 98, 99])
  expect([low, high]).toEqual(['97', '99'])
  expect(looks[1]!.opacity).toBeCloseTo((looks[0]!.opacity! + looks[2]!.opacity!) / 2)
  // Zero alone is not strong.
  expect(shades([0, 0]).looks[0]!.opacity).toBe(looks[0]!.opacity)
})

test('a cell per value, nothing where there is none, and the pointer reads both', () => {
  const { model, drawing } = draw(heatmap, {
    x: ['a', 'b'],
    y: ['Mon', 'Tue'],
    values: [
      [1, null],
      [0, 4],
    ],
  })
  expect(only(drawing.marks, 'box')).toHaveLength(3)
  for (const active of [
    { index: 0, series: 0 },
    { index: 1, series: 0 },
    { index: 1, series: 1 },
  ]) {
    const { x, y } = drawing.anchor(active)
    expect(drawing.find(x, y)).toEqual(active)
  }
  expect(model.describe({ index: 1, series: 0 })).toEqual({
    title: 'Mon, b',
    rows: [{ name: 'Value', value: 'No data' }],
  })
  expect(model.summary).toBe('High 4: Tue, b. Low 0: Tue, a')
  expect(model.table().rows).toEqual([
    ['Mon', '1', '–'],
    ['Tue', '0', '4'],
  ])
})

const cohorts = {
  x: [0, 1, 2],
  series: [
    { name: '2026-01-01', size: 200, values: [200, 100, 50] },
    { name: '2026-01-02', size: 50, values: [50, 10], incomplete: 1 },
  ],
}

test('retention is the share of a cohort; what has not begun is empty, not 0', () => {
  const { model, drawing } = draw(retention, cohorts)
  expect(model.table()).toEqual({
    columns: ['Start', 'People', 'Day 0', 'Day 1', 'Day 2'],
    rows: [
      ['Jan 1, 2026', '200', '100% · 200', '50% · 100', '25% · 50'],
      ['Jan 2, 2026', '50', '100% · 50', '20% · 10 (Incomplete)', '–'],
    ],
  })
  const boxes = only(drawing.marks, 'box')
  expect(boxes.filter(({ dash }) => dash)).toHaveLength(1)
  expect(boxes.filter(({ dash }) => !dash)).toHaveLength(5)
  // Coming back is measured against the best that came back, not against the start.
  expect(model.scale).toMatchObject({ low: '0%', high: '50%' })
  expect(model.describe({ index: 1, series: 1 })).toEqual({
    title: 'Jan 2, 2026, Day 1',
    note: 'Incomplete',
    rows: [
      { name: 'Came back', value: '20%' },
      { name: 'People', value: '10 of 50' },
    ],
  })
})

test('the curve shows the same shares, and only the unfinished end of a cohort dashed', () => {
  const { model, drawing } = draw(retentionCurve, cohorts)
  expect(model.data.series.map(({ values }) => values)).toEqual([
    [1, 0.5, 0.25],
    [1, 0.2, null],
  ])
  const dashed = only(drawing.marks, 'line').filter(({ dash }) => dash)
  expect(dashed.map(({ series }) => series)).toEqual(['2026-01-02'])
  expect(model.describe({ index: 1, series: 0 })).toMatchObject({
    title: 'Day 1',
    rows: [
      { name: 'Jan 1, 2026', value: '50%', change: '100 of 200' },
      { name: 'Jan 2, 2026', value: '20%', change: '10 of 50, Incomplete' },
    ],
  })
  expect(model.select({ index: 1, series: 1 })).toEqual({ x: 1, series: '2026-01-02', value: 10 })
  expect(model.notes).toEqual([])
})

test.each<[string, object, string, RegExp]>([
  [
    'a row that is too short',
    { type: 'heatmap', x: ['a', 'b'], y: ['c'], values: [[1]] },
    'values[0]',
    /one per x/,
  ],
  ['a missing row', { type: 'heatmap', x: ['a'], y: ['c', 'd'], values: [[1]] }, 'values', /per y/],
  ['no y', { type: 'heatmap', x: ['a'], values: [[1]] }, 'y', /array/],
  [
    'more people than the cohort has',
    { type: 'retention', x: [0], series: [{ name: 'a', size: 5, values: [6] }] },
    'series[0].values[0]',
    /not a share/,
  ],
  [
    'a cohort without a size',
    { type: 'retention', x: [0], series: [{ name: 'a', values: [6] }] },
    'series[0].size',
    /people/,
  ],
  ['periods that go back', { type: 'retention-curve', x: [1, 0], series: [] }, 'x[1]', /ascend/],
  [
    'more values than periods',
    { type: 'retention', x: [0], series: [{ name: 'a', size: 5, values: [5, 4] }] },
    'series[0].values',
    /at most one/,
  ],
])('explains %s', (_, spec, path, fix) => {
  const result = validate(spec)
  const errors = result.ok ? [] : result.errors
  expect(errors.map((error) => error.path)).toContain(path)
  expect(errors.find((error) => error.path === path)!.fix).toMatch(fix)
})

import { expect, test } from 'vitest'
import { lifecycle as lifecycleKind } from '../src/charts/lifecycle-chart.tsx'
import { stickiness } from '../src/charts/stickiness-chart.tsx'
import { describeMark, tabulate } from '../src/core/describe.ts'
import { layoutSeries } from '../src/core/layout.ts'
import { readLifecycle, readStickiness } from '../src/core/read-presets.ts'
import { createSeriesModel } from '../src/core/series.ts'
import { defaultText } from '../src/core/text.ts'
import { context, draw } from './draw.ts'

const lifecycle = (series: { name: string; values: (number | null)[] }[]) => {
  const { options, issues } = readLifecycle({ x: ['2026-01', '2026-02'], series })
  expect(issues).toEqual([])
  return createSeriesModel(options, 'en-US', defaultText, false)
}

test('dormant people lie below the axis but are counted up', () => {
  const model = lifecycle([
    { name: 'dormant', values: [30, 10] },
    { name: 'new', values: [20, 5] },
    { name: 'returning', values: [50, 60] },
  ])
  // Whatever the order in the spec, returning people are at the axis.
  expect(model.series.map(({ name, spans }) => [name, spans[0]])).toEqual([
    ['returning', [0, 50]],
    ['new', [50, 70]],
    ['dormant', [0, -30]],
  ])
  const { rows } = describeMark(model, { index: 0, series: 2 }, 'en-US', defaultText)
  expect(rows.find(({ active }) => active)).toMatchObject({ name: 'dormant', value: '30' })
  expect(tabulate({ ...model, totals: null }, defaultText).rows[0]).toEqual([
    'Jan 2026',
    '50',
    '20',
    '30',
  ])
  const layout = layoutSeries(model, 600, 300, (text) => text.length * 6, 'en-US')
  expect(layout.valueTicks.every(({ label }) => !label.startsWith('-'))).toBe(true)
  expect(layout.value(-30)).toBeGreaterThan(layout.value(0))
})

test('a bar below the axis has its count under it', () => {
  const model = lifecycle([{ name: 'dormant', values: [30, 10] }])
  const layout = layoutSeries(model, 600, 300, (text) => text.length * 6, 'en-US')
  expect(layout.dataLabels.map(({ label }) => label)).toEqual(['30', '10'])
  expect(layout.dataLabels[0]!.y).toBeGreaterThan(layout.value(-30))
})

test('counts of people are not negative, and active periods count up from 1', () => {
  const read = readLifecycle({ x: ['a'], series: [{ name: 'dormant', values: [-3] }] })
  expect(read.issues.map(({ path }) => path)).toEqual(['series[0].values[0]'])
  const sticky = readStickiness({ x: [1, 3], series: [{ name: 's', values: [5, 2] }] })
  expect(sticky.issues).toMatchObject([{ path: 'x[1]', fix: expect.stringMatching(/^Use 2:/) }])
})

test('a stage without a value says so, as the stack is lower without it', () => {
  const notes = (values: (number | null)[]) =>
    draw(lifecycleKind, {
      x: ['2026-01', '2026-02'],
      series: [
        { name: 'new', values },
        { name: 'returning', values: [50, 50] },
      ],
    }).model.notes
  expect(notes([30, 20])).toEqual([])
  expect(notes([30, null])).toEqual(['The bars leave out missing values.'])
  expect(notes([30])).toEqual(['New has 1 of 2 values.', 'The bars leave out missing values.'])
})

test('each group of stickiness has its own share, unless a value is not known', () => {
  const rows = (web: (number | null)[], loading = false) => {
    const series = [
      { name: 'Web', values: web },
      { name: 'App', values: [10, 20, 10], previous: [5, 20, 10] },
    ]
    const { model } = stickiness.read({ x: [1, 2, 3], series }, { ...context, loading })
    return model.describe({ index: 0, series: 0 })!.rows.map(({ name, change }) => [name, change])
  }
  const previous = ['Previous period', undefined]
  expect(rows([100, 60, 40])).toEqual([
    ['Web', '50% of all'],
    ['App', '25% of all, +100%'],
    previous,
  ])
  expect(rows([100, null, 40])).toEqual([
    ['Web', undefined],
    ['App', '25% of all, +100%'],
    previous,
  ])
  expect(rows([100, 60, 40], true)).toEqual([['Web', undefined], ['App', '+100%'], previous])
})

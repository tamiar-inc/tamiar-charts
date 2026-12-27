import { expect, test } from 'vitest'
import { funnel } from '../src/charts/funnel-chart.ts'
import { pieKind } from '../src/charts/pie-kind.ts'
import { proportion } from '../src/charts/proportion-chart.ts'
import type { Mark } from '../src/core/marks.ts'
import { validate } from '../src/schema/index.ts'
import { draw, only } from './draw.ts'

const parts = [
  { label: 'a', value: 50 },
  { label: 'b', value: 30 },
  { label: 'c', value: 20 },
]
const pie = pieKind('pie')

test('slices are as large as their share, and the pointer finds them', () => {
  const { model, drawing } = draw(pie, { parts })
  expect(only(drawing.marks, 'path')).toHaveLength(3)
  const found = Array.from({ length: 1000 }, (_, step) => {
    const angle = ((step + 0.5) / 1000) * 2 * Math.PI
    return drawing.find(300 + 40 * Math.sin(angle), 150 - 40 * Math.cos(angle))!.index
  })
  const count = (index: number) => found.filter((other) => other === index).length
  expect([0, 1, 2].map(count)).toEqual([500, 300, 200])
  for (const index of [0, 1, 2]) {
    const { x, y } = drawing.anchor({ index, series: 0 })
    expect(drawing.find(x, y)).toEqual({ index, series: 0 })
  }
  expect(drawing.find(5, 5)).toBeNull()
  expect(model.describe({ index: 1, series: 0 })!.rows).toMatchObject([
    { name: 'b', value: '30', change: '30%' },
  ])
})

test('the tooltip of a part is in the middle of its slice or ring', () => {
  const halves = [
    { label: 'a', value: 1 },
    { label: 'b', value: 1 },
  ]
  for (const [type, share] of [
    ['pie', 1 / 2],
    ['donut', (1 + 0.62) / 2],
  ] as const) {
    const { drawing } = draw(pieKind(type), { parts: halves })
    const [mark] = only(drawing.marks, 'path')
    const radius = Number(/^M0 -([\d.]+)/.exec(mark!.path)![1])
    const places = [0, 1].map((index) => drawing.anchor({ index, series: 0 }))
    expect(places.map(({ x }) => (x - 300) / radius)).toEqual([
      expect.closeTo(share),
      expect.closeTo(-share),
    ])
    expect(places.map(({ y }) => y)).toEqual([expect.closeTo(150), expect.closeTo(150)])
  }
})

test('what the parts leave of the total is there, gray and named', () => {
  const { model, drawing } = draw(proportion, { total: 200, parts })
  expect(model.table().rows.at(-1)).toEqual(['Not listed', '100', '50%'])
  const boxes = only(drawing.marks, 'box')
  expect(boxes.at(-1)).toMatchObject({ x: 300, width: 300, fill: 'var(--tc-rule)' })
  // Rounding of decimals is not a part.
  const decimals = [0.1, 0.2].map((value) => ({ label: `${value}`, value }))
  expect(draw(proportion, { total: 0.3, parts: decimals }).model.data.parts).toHaveLength(2)
})

test('parts that overlap are bars of their own, in every type', () => {
  for (const kind of [pie, pieKind('donut'), proportion]) {
    const { model, drawing } = draw(kind, { total: 60, additive: false, parts })
    expect(model.notes).toEqual(['The parts overlap, so they do not add up to the total.'])
    const boxes = only(drawing.marks, 'box').filter(({ series }) => series)
    expect(boxes.map(({ x, width }) => [x, Math.round(width)])).toEqual([
      [0, 500],
      [0, 300],
      [0, 200],
    ])
  }
  const alone = draw(pie, { additive: false, parts })
  expect(alone.model.table().columns).toEqual(['', 'Value'])
})

test('many parts are no error, whole or beside each other', () => {
  const many = Array.from({ length: 150_000 }, (_, index) => ({ label: `${index}`, value: 1 }))
  expect(only(draw(pie, { parts: many }).drawing.marks, 'path')).toHaveLength(150_000)
  const beside = draw(pie, { parts: many, additive: false }).drawing
  expect(only(beside.marks, 'box')).toHaveLength(150_000)
})

test('other is gray and does not take a color', () => {
  const { model } = draw(pie, {
    parts: [{ label: 'Other', value: 1, other: true }, ...parts],
  })
  expect(model.data.parts.map(({ color }) => color)).toEqual([
    'var(--tc-c-other)',
    'var(--tc-c1)',
    'var(--tc-c2)',
    'var(--tc-c3)',
  ])
})

test('names that do not fit around a pie are in the legend', () => {
  expect(draw(pie, { parts }).drawing.needsLegend).toBe(false)
  const long = parts.map(({ label, value }) => ({ label: `Visits by ${label}`, value }))
  expect(draw(pie, { parts: long }, 240).drawing.needsLegend).toBe(true)
  const small = Array.from({ length: 8 }, (_, index) => ({ label: `${index}`, value: 9 ** index }))
  const { labels, needsLegend } = draw(pie, { parts: small }).drawing
  expect(needsLegend).toBe(true)
  expect(labels!.map(({ label }) => label)).toEqual(['9.88%', '88.9%'])
})

test('a funnel shows who is left and who was lost at each step', () => {
  const steps = [
    { label: 'Cart', value: 200 },
    { label: 'Payment', value: 100 },
    { label: 'Order', value: 80 },
  ]
  const { model, drawing } = draw(funnel, { steps })
  expect(model.table().rows).toEqual([
    ['Cart', '200', '100%', '–', '–'],
    ['Payment', '100', '50%', '50%', '100'],
    ['Order', '80', '40%', '80%', '20'],
  ])
  const barsOf = (marks: Mark[]) =>
    only(marks, 'box').filter(({ fill, opacity }) => fill === 'var(--tc-c1)' && !opacity)
  const bars = barsOf(drawing.marks)
  const whole = bars[0]!.height
  expect(bars.map(({ height }) => height / whole)).toEqual([1, 0.5, 0.4])
  expect(new Set(bars.map(({ y, height }) => y + height))).toEqual(new Set([300]))
  expect(bars[0]!.x).toBeLessThan(bars[1]!.x)
  bars.forEach(({ x }, index) => {
    expect(drawing.find(x + 1, 150)).toEqual({ index, series: 0 })
  })
  expect(drawing.move({ index: 0, series: 0 }, 'ArrowRight')).toEqual({ index: 1, series: 0 })

  const down = draw(funnel, { steps, direction: 'down' }).drawing
  expect(barsOf(down.marks).map(({ width }) => width)).toEqual([600, 300, 240])
  expect(down.move({ index: 0, series: 0 }, 'ArrowDown')).toEqual({ index: 1, series: 0 })
  expect(draw(funnel, { steps: [steps[0], { label: 'x', value: 0 }] }).model.summary).toBe(
    'Cart 200 (100%), x 0 (0%)',
  )
})

test.each<[string, object, string, RegExp]>([
  [
    'a negative part',
    { type: 'pie', parts: [{ label: 'a', value: -1 }] },
    'parts[0].value',
    /0 or/,
  ],
  ['a part without a value', { type: 'pie', parts: [{ label: 'a' }] }, 'parts[0].value', /leave/],
  [
    'a part of null',
    { type: 'pie', parts: [{ label: 'a', value: null }] },
    'parts[0].value',
    /leave/,
  ],
  ['two equal labels', { type: 'donut', parts: [parts[0], parts[0]] }, 'parts[1].label', /unique/],
  ['too much for the total', { type: 'donut', total: 90, parts }, 'total', /additive to false/],
  [
    'an overlapping part above the total',
    { type: 'pie', total: 40, additive: false, parts },
    'total',
    /leave total out/,
  ],
  ['no parts', { type: 'proportion' }, 'parts', /\{label, value\}/],
  [
    'a step that gains people',
    { type: 'funnel', steps: parts.toReversed() },
    'steps[1].value',
    /bar chart/,
  ],
  ['an unknown direction', { type: 'funnel', direction: 'up', steps: parts }, 'direction', /down/],
])('explains %s', (_, spec, path, fix) => {
  const result = validate(spec)
  const errors = result.ok ? [] : result.errors
  expect(errors[0]).toMatchObject({ path, fix: expect.stringMatching(fix) })
})

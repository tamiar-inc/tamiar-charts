import { expect, test } from 'vitest'
import { barMarks } from '../src/charts/bar-marks.ts'
import { areaMarks, lineMarks, type MarksOf } from '../src/charts/line-marks.ts'
import { axisMarks, gridMarks } from '../src/core/axis-marks.ts'
import { markBox } from '../src/core/geometry.ts'
import { layoutSeries } from '../src/core/layout.ts'
import type { Mark } from '../src/core/marks.ts'
import { type Props, readSeries, type SeriesType } from '../src/core/read.ts'
import { createSeriesModel } from '../src/core/series.ts'
import { defaultText } from '../src/core/text.ts'
import { thin } from '../src/core/thin.ts'

const marksOf: Record<SeriesType, MarksOf> = {
  line: lineMarks,
  slope: lineMarks,
  area: areaMarks,
  bar: barMarks,
}

function draw(type: SeriesType, props: object, width = 600, height = 300) {
  const { options, issues } = readSeries(type, props as Props)
  expect(issues).toEqual([])
  const model = createSeriesModel(options, 'en-US', defaultText, false)
  const layout = layoutSeries(model, width, height, (text) => text.length * 6, 'en-US')
  return { model, layout, marks: marksOf[type](model, layout) }
}

const only = <Kind extends Mark['kind']>(marks: Mark[], kind: Kind) =>
  marks.filter((mark): mark is Extract<Mark, { kind: Kind }> => mark.kind === kind)

const names = (count: number) => Array.from({ length: count }, (_, index) => `n${index}`)

function groupBy<Item>(items: Item[], group: (item: Item) => number): Map<number, Item[]> {
  const groups = new Map<number, Item[]>()
  for (const item of items) groups.set(group(item), [...(groups.get(group(item)) ?? []), item])
  return groups
}

/** Repeatable values between 0 and 1. */
function noise(count: number, seed = 1): number[] {
  let random = seed
  return Array.from(
    { length: count },
    () => (random = (random * 16_807) % 2_147_483_647) / 2_147_483_647,
  )
}

test('a line has the exact place of every value, and NaN where there is none', () => {
  const values = [1, null, 3, 4]
  const { layout, marks } = draw('line', { x: names(4), series: [{ name: 's', values }] })
  const [line] = only(marks, 'line')
  expect(line!.x).toEqual(layout.at)
  expect(line!.y).toEqual(values.map((value) => (value === null ? NaN : layout.value(value))))
})

test('unfinished periods are dashed from the last finished point on', () => {
  const { layout, marks } = draw('line', {
    x: names(4),
    series: [{ name: 's', values: [1, 2, 3, 4], previous: [4, 3, 2, 1] }],
    incomplete: 1,
  })
  const [previous, solid, dashed] = only(marks, 'line')
  expect(previous).toMatchObject({ lineWidth: 1, opacity: 0.6, x: layout.at })
  expect(solid!.x).toEqual(layout.at.slice(0, 3))
  expect(solid!.dash).toBeUndefined()
  expect(dashed!.x).toEqual(layout.at.slice(2))
  expect(dashed!.dash).toEqual([4, 5])
  const symbols = only(marks, 'path')
  expect(symbols.map(({ x }) => x)).toEqual(layout.at)
  // The unfinished one is hollow.
  expect(symbols.map(({ fill }) => fill)).toEqual([
    ...Array.from({ length: 3 }, () => 'var(--tc-c1)'),
    'var(--tc-bg)',
  ])
})

test('dense lines mark the last point and those without neighbors', () => {
  const values = names(100).map((_, index) => (index === 49 || index === 51 ? null : index))
  const symbols = ({ marks }: ReturnType<typeof draw>) => only(marks, 'path').map(({ x }) => x)
  const line = draw('line', { x: names(100), series: [{ name: 's', values }] })
  expect(symbols(line)).toEqual([line.layout.at[50], line.layout.at[99]])
  const area = draw('area', { x: names(100), series: [{ name: 's', values }] })
  expect(symbols(area)).toEqual([area.layout.at[50]])
})

test('an area lies between its base and its values', () => {
  const { layout, marks } = draw('area', {
    stacked: true,
    x: names(2),
    series: [
      { name: 'a', values: [1, 2] },
      { name: 'b', values: [3, 4] },
    ],
  })
  const [a, b] = only(marks, 'area')
  expect(a!.low).toEqual([0, 0].map(layout.value))
  expect(a!.high).toEqual(b!.low)
  expect(b!.high).toEqual([4, 6].map(layout.value))
  expect(only(marks, 'line')).toHaveLength(2)
})

test('bars are exactly the boxes that the pointer finds', () => {
  for (const horizontal of [false, true]) {
    const { model, layout, marks } = draw('bar', {
      horizontal,
      x: names(3),
      series: [{ name: 's', values: [5, -5, null] }],
    })
    const boxes = only(marks, 'box')
    expect(boxes).toHaveLength(2)
    boxes.forEach((box, index) => expect(box).toMatchObject(markBox(model, layout, 0, index)!))
    // Round at the end that shows the value, square at zero.
    const ends = horizontal
      ? [
          [0, 2, 2, 0],
          [2, 0, 0, 2],
        ]
      : [
          [2, 2, 0, 0],
          [0, 0, 2, 2],
        ]
    expect(boxes.map(({ radii }) => radii)).toEqual(ends)
  }
})

test('stacked bars leave a hairline at the base, and only the outermost is round', () => {
  const { model, layout, marks } = draw('bar', {
    stacked: true,
    x: ['a'],
    series: [
      { name: 'a', values: [5] },
      { name: 'b', values: [5] },
    ],
  })
  const [a, b] = only(marks, 'box')
  const [first, second] = [0, 1].map((order) => markBox(model, layout, order, 0)!)
  expect(a).toMatchObject({ y: first!.y, height: first!.height - 1 })
  expect(b).toMatchObject({ y: second!.y, height: second!.height - 1 })
  expect([a!.radii, b!.radii]).toEqual([undefined, [2, 2, 0, 0]])
})

test('the previous period is a mark across each bar, also where the bar is missing', () => {
  const { model, layout, marks } = draw('bar', {
    x: names(2),
    series: [
      { name: 'a', values: [5, null], previous: [4, 3] },
      { name: 'b', values: [1, 1] },
    ],
  })
  const targets = only(marks, 'box').filter(({ fill }) => fill === 'var(--tc-fg)')
  expect(targets.map(({ y, height }) => y + height / 2)).toEqual([4, 3].map(layout.value))
  expect(targets[0]!.x).toBeCloseTo(markBox(model, layout, 0, 0)!.x)
  expect(targets[1]!.x + targets[1]!.width).toBeCloseTo(markBox(model, layout, 1, 1)!.x)
})

test('the grid has a line per tick and one at zero', () => {
  const { layout } = draw('bar', { x: names(2), series: [{ name: 's', values: [5, -5] }] })
  const grid = only(gridMarks(layout), 'box')
  expect(grid).toHaveLength(layout.valueTicks.length + 1)
  expect(grid.at(-1)).toMatchObject({ fill: 'var(--tc-axis)', sharp: true, height: 1 })
  expect(grid.at(-1)!.y + 0.5).toBe(layout.value(0))
})

test('a torn axis is a zigzag, references are lines over the marks', () => {
  const { layout } = draw('line', {
    x: ['a', 'b'],
    series: [{ name: 's', values: [97, 99] }],
    references: [
      { label: 'goal', value: 98 },
      { label: 'start', x: 'a' },
    ],
  })
  const [torn] = only(gridMarks(layout), 'line')
  expect(torn!.x.at(-1)).toBeCloseTo(layout.plot.x + layout.plot.width)
  const [goal, start] = axisMarks(layout).slice(-2) as { width: number; height: number }[]
  expect(goal).toMatchObject({ width: layout.plot.width, height: 1 })
  expect(start).toMatchObject({ width: 1, height: layout.plot.height })
})

test('few points are all kept', () => {
  expect(thin([0, 10, 20], [1, NaN, 3])).toEqual([0, 1, 2])
  expect(thin([], [])).toEqual([])
  expect(thin([5], [1])).toEqual([0])
})

test('thinning keeps the first, last and extreme points of every pixel, and every gap', () => {
  const count = 20_000
  const x = names(count).map((_, index) => (index / count) * 300)
  const gaps = new Set([700, 701, 702, 9000, 9500, 19_999])
  const [low, high] = [1, 2].map((seed) =>
    noise(count, seed).map((value, index) => (gaps.has(index) ? NaN : value)),
  ) as [number[], number[]]
  const kept = thin(x, low, high)
  expect(kept.length).toBeLessThan(300 * 6 + gaps.size * 6)
  expect(kept).toEqual(kept.toSorted((a, b) => a - b))

  const inColumn = (indexes: number[]) =>
    groupBy(
      indexes.filter((index) => !gaps.has(index)),
      (index) => Math.floor(x[index]!),
    )
  const all = inColumn(x.map((_, index) => index))
  const some = inColumn(kept)
  for (const [column, indexes] of all) {
    for (const edge of [low, high]) {
      const extremes = (of: number[]) => {
        const values = of.map((index) => edge[index]!)
        return [Math.min(...values), Math.max(...values)]
      }
      expect(extremes(some.get(column)!)).toEqual(extremes(indexes))
    }
    expect(some.get(column)!.at(0)).toBe(indexes.at(0))
    expect(some.get(column)!.at(-1)).toBe(indexes.at(-1))
  }
  // Points on both sides of a gap are never joined.
  for (const gap of [700, 9000, 9500, 19_999]) expect(kept).toContain(gap)
})

test('bars thinner than a pixel show every extreme of every series', () => {
  const count = 5000
  const series = [1, 2, 3].map((seed) => ({
    name: `s${seed}`,
    values: noise(count, seed).map((value) => Math.round((value - 0.3) * 1000)),
  }))
  series[0]!.values[1234] = 5000
  series[2]!.values[4321] = -4000
  const { model, layout, marks } = draw('bar', { x: names(count), series })
  const boxes = only(marks, 'box')
  expect(boxes.length).toBeLessThanOrEqual(600 * 3 * 2)
  expect(boxes.every(({ width, sharp }) => width === 1 && sharp)).toBe(true)
  model.series.forEach(({ name, values }, order) => {
    const own = boxes.filter((box) => box.series === name)
    const [low, high] = [Math.min, Math.max].map((most) =>
      layout.value(most(...values.map(Number))),
    )
    expect(Math.min(...own.map(({ y }) => y))).toBeCloseTo(high!)
    expect(Math.max(...own.map(({ y, height }) => y + height))).toBeCloseTo(low!)
    // Each is one of the bars there are.
    const real = new Set(values.map((_, index) => markBox(model, layout, order, index)!.height))
    expect(own.every(({ height }) => real.has(height))).toBe(true)
  })
  // Shorter bars are painted later, so none hides behind another.
  boxes.slice(1).forEach(({ height }, index) => {
    expect(height).toBeLessThanOrEqual(boxes[index]!.height + 1e-9)
  })
})

test('a dense stack keeps the highest stack of each pixel whole, and its gaps', () => {
  const count = 5000
  const values = (seed: number) =>
    noise(count, seed).map((value, index) => (index > 2000 && index < 2500 ? null : value))
  const { model, layout, marks } = draw('bar', {
    stacked: true,
    x: names(count),
    series: [1, 2].map((seed) => ({ name: `s${seed}`, values: values(seed) })),
  })
  const boxes = only(marks, 'box')
  const top = layout.value(Math.max(...model.totals!.map(Number)))
  expect(Math.min(...boxes.map(({ y }) => y))).toBeCloseTo(top)
  for (const parts of groupBy(boxes, ({ x }) => x).values()) {
    expect(parts).toHaveLength(2)
    expect(parts[1]!.y + parts[1]!.height).toBeCloseTo(parts[0]!.y)
  }
  const [from, to] = [2001, 2499].map((index) => layout.at[index]!)
  expect(boxes.filter(({ x }) => x > from! + 1 && x < to! - 1)).toEqual([])
})

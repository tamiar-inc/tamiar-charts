import { afterEach, expect, test, vi } from 'bun:test'
import { elbowPath } from '../src/core/elbow.ts'
import { colors, CUT_OUT, type Mark } from '../src/core/marks.ts'
import { paint, type PaintOptions } from '../src/core/paint.ts'
import { recordedContext } from './recorded-canvas.ts'

afterEach(() => vi.unstubAllGlobals())

const draw = (marks: Mark[], options: Partial<PaintOptions> = {}) => {
  const { context, drawn } = recordedContext()
  const resolve = (color: string) => `resolved ${color}`
  paint(context, marks, {
    ratio: 1,
    area: { x: 0, y: 0, width: 600, height: 300 },
    emphasis: null,
    resolve,
    ...options,
  })
  return drawn
}

test('a line is interrupted at a gap', () => {
  const [line] = draw([
    { kind: 'line', x: [0, 1, 2, 3, 4], y: [5, 6, NaN, 7, 8], stroke: 'var(--a)', dash: [4, 5] },
  ])
  expect(line).toMatchObject({ by: 'stroke', color: 'resolved var(--a)', dash: [4, 5] })
  expect(line!.steps).toEqual([
    ['moveTo', 0, 5],
    ['lineTo', 1, 6],
    ['moveTo', 3, 7],
    ['lineTo', 4, 8],
  ])
})

test('a point alone between gaps is a dot', () => {
  const [line] = draw([{ kind: 'line', x: [0, 1, 2, 3], y: [NaN, 6, NaN, NaN], stroke: 'a' }])
  expect(line!.steps).toEqual([['moveTo', 1, 6], ['closePath']])
})

test('an area is closed before a gap', () => {
  const [area] = draw([
    { kind: 'area', x: [0, 1, 2, 3], low: [9, 9, NaN, 9], high: [5, 6, NaN, 7], fill: '#123' },
  ])
  expect(area!.steps).toEqual([
    ['moveTo', 0, 5],
    ['lineTo', 1, 6],
    ['lineTo', 1, 9],
    ['lineTo', 0, 9],
    ['closePath'],
    ['moveTo', 3, 7],
    ['lineTo', 3, 9],
    ['closePath'],
  ])
})

test('sharp boxes lie on whole pixels of the screen and never vanish', () => {
  const box: Mark = { kind: 'box', x: 10.3, y: 20.3, width: 100, height: 1, sharp: true, fill: 'a' }
  for (const ratio of [1, 1.25, 1.5, 2, 3]) {
    const [, ...edges] = draw([box], { ratio })[0]!.steps[0]!
    for (const edge of edges) expect((edge * ratio) % 1).toBeCloseTo(0)
  }
  const [, , , , height] = draw([{ ...box, height: 0.1 }], { ratio: 2 })[0]!.steps[0]!
  expect(height).toBe(0.5)
})

test('other boxes keep their exact size', () => {
  const box: Mark = { kind: 'box', x: 1.1, y: 2.2, width: 3.3, height: 4.4, fill: 'a' }
  expect(draw([box])[0]!.steps).toEqual([['rect', 1.1, 2.2, 3.3, 4.4]])
  const radii = [2, 2, 0, 0]
  expect(draw([{ ...box, radii }])[0]!.steps).toEqual([['roundRect', 1.1, 2.2, 3.3, 4.4, radii]])
})

test('paths are placed, filled and then outlined', () => {
  const symbol: Mark = {
    kind: 'path',
    path: 'M0 0',
    x: 3,
    y: 4,
    fill: 'a',
    stroke: 'b',
    lineWidth: 1.5,
  }
  const drawn = draw([symbol], { ratio: 2, area: { x: 30, y: 100, width: 600, height: 300 } })
  expect(drawn.map(({ by, color }) => `${by} ${color}`)).toEqual([
    'fill resolved a',
    'stroke resolved b',
  ])
  expect(drawn[1]).toMatchObject({ lineWidth: 1.5, transform: [2, 0, 0, 2, 6 - 30, 8 - 100] })
})

test('of long dashed links, only what is on the canvas takes time', () => {
  const link = (lanes: number[], across: number[]) =>
    elbowPath({ direction: 'down', start: 20, end: 5000, across, lanes })
  // Across the canvas, back over it in the next lane, beside it, and down through it.
  const paths = [
    link([100, 200], [-50_003, 40_002, -20_000]),
    link([900], [30_000, -30_000]),
    link([], [300]),
  ]
  /** Where dashes start on straight lines that can be seen, and how many there are in all. */
  const dashesOf = (path: string) => {
    const seen: number[][] = []
    let [fromX, fromY, length, count] = [0, 0, 0, 0]
    for (const [step] of path.matchAll(/[MLA][^MLA]*/g)) {
      const [x, y] = step.slice(1).split(' ').slice(-2).map(Number) as [number, number]
      const size = Math.hypot(x - fromX, y - fromY)
      if (step.startsWith('M')) length = 0
      else if (step.startsWith('A')) length += (size / Math.SQRT2 / 2) * Math.PI
      else {
        for (let at = Math.ceil(length / 7) * 7 - length; at < size; at += 7) {
          const place = [fromX + ((x - fromX) * at) / size, fromY + ((y - fromY) * at) / size]
          count++
          if (place.every((value, side) => value > 0 && value < [600, 300][side]!)) seen.push(place)
        }
        length += size
      }
      ;[fromX, fromY] = [x, y]
    }
    return { count, seen }
  }
  for (const [index, path] of paths.entries()) {
    const mark: Mark = { kind: 'path', path, x: 0, y: 0, stroke: 'a', dash: [3, 4] }
    const [[trimmed]] = draw([mark])[0]!.steps as unknown as [[string]]
    const [all, left] = [dashesOf(path), dashesOf(trimmed)]
    expect(left.count, path).toBeLessThan(500)
    expect(left.seen.length, path).toBe([171, 0, 40][index])
    left.seen.forEach((place, order) => {
      place.forEach((value, side) => expect(value).toBeCloseTo(all.seen[order]![side]!, 5))
    })
    expect(left.seen).toHaveLength(all.seen.length)
  }
  // Others stay as they are.
  const solid: Mark = { kind: 'path', path: paths[0]!, x: 0, y: 0, stroke: 'a' }
  expect(draw([solid])[0]!.steps).toEqual([[paths[0]]])
})

test('what is cut out has no color, and lines replace what they cross', () => {
  const box = { kind: 'box', x: 0, y: 0, width: 1, height: 1 } as const
  const drawn = draw([
    { ...box, fill: CUT_OUT, stroke: 'a' },
    { ...box, fill: colors.rule },
  ])
  expect(drawn.map(({ by, mode }) => `${by} ${mode}`)).toEqual([
    'fill destination-out',
    'stroke source-over',
    'fill destination-out',
    'fill source-over',
  ])
  expect(drawn.map(({ color }) => color)).toEqual([
    '#000',
    'resolved a',
    '#000',
    'resolved var(--tc-rule)',
  ])
})

test('nothing is cut out on paper', () => {
  const box = { kind: 'box', x: 0, y: 0, width: 1, height: 1 } as const
  const marks: Mark[] = [
    { ...box, fill: CUT_OUT },
    { ...box, fill: colors.rule },
  ]
  const drawn = draw(marks, { ground: 'paper' })
  expect(drawn.map(({ mode, color }) => `${mode} ${color}`)).toEqual([
    'source-over resolved paper',
    'source-over resolved var(--tc-rule)',
  ])
})

test('other series step back, axes do not', () => {
  const rule = { kind: 'box', x: 0, y: 0, width: 1, height: 1, fill: 'a' } as const
  const marks: Mark[] = [rule, { ...rule, series: 'Web' }, { ...rule, series: 'App', opacity: 0.2 }]
  const alphas = (emphasis: string | null) => draw(marks, { emphasis }).map(({ alpha }) => alpha)
  expect(alphas(null)).toEqual([1, 1, 0.2])
  expect(alphas('Web')).toEqual([1, 1, 0.03])
  expect(alphas('App')).toEqual([1, 0.15, 0.2])
})

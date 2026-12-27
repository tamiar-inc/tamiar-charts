import { afterEach, expect, test, vi } from 'vitest'
import { colors, CUT_OUT, type Mark } from '../src/core/marks.ts'
import { paint, type PaintOptions } from '../src/core/paint.ts'
import { recordedContext } from './recorded-canvas.ts'

afterEach(() => vi.unstubAllGlobals())

const draw = (marks: Mark[], options: Partial<PaintOptions> = {}) => {
  const { context, drawn } = recordedContext()
  const resolve = (color: string) => `resolved ${color}`
  paint(context, marks, { ratio: 1, offset: 0, emphasis: null, resolve, ...options })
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
  const drawn = draw([symbol], { ratio: 2, offset: 100 })
  expect(drawn.map(({ by, color }) => `${by} ${color}`)).toEqual([
    'fill resolved a',
    'stroke resolved b',
  ])
  expect(drawn[1]).toMatchObject({ lineWidth: 1.5, transform: [2, 0, 0, 2, 6, 8 - 100] })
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

import { expect, test } from 'bun:test'
import { createValueScale } from '../src/core/scale.ts'

const scale = (
  low: number,
  high: number,
  options: Partial<Parameters<typeof createValueScale>[2]> = {},
) =>
  createValueScale(low, high, {
    count: 5,
    format: 'number',
    fromZero: false,
    integers: false,
    ...options,
  })

test('starts at zero unless a line would be flat far from it', () => {
  expect(scale(30, 100)).toMatchObject({ domain: [0, 100], truncated: false })
  expect(scale(90, 100)).toMatchObject({ domain: [90, 100], truncated: true })
  expect(scale(-100, -95)).toMatchObject({ domain: [-100, -95], truncated: true })
  expect(scale(90, 100, { fromZero: true })).toMatchObject({ domain: [0, 100], truncated: false })
  expect(scale(-3, 100).domain[0]).toBeLessThanOrEqual(-3)
})

test('copes with one value', () => {
  expect(scale(50, 50)).toMatchObject({ domain: [0, 50], truncated: false })
  expect(scale(0, 0).domain).toEqual([0, 1])
  expect(scale(-5, -5).domain[1]).toBe(0)
})

test('ticks are exact and cover the data', () => {
  expect(scale(0, 0.3).ticks).toEqual([0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3])
  expect(scale(0, 2, { integers: true }).ticks).toEqual([0, 1, 2])
  expect(scale(0, 5400, { format: 'duration' }).ticks).toEqual([0, 1800, 3600, 5400])
  for (const [low, high] of [
    [-731, 12],
    [1e-9, 4e-9],
    [3, 9.1e15],
  ] as const) {
    const { ticks } = scale(low, high)
    expect(ticks[0]).toBeLessThanOrEqual(low)
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(high)
    expect(ticks.length).toBeLessThan(12)
  }
})

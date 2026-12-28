import { expect, test } from 'bun:test'
import { divideCircle, sectorPath } from '../src/core/sector.ts'

test('sectors follow each other from the top, and nothing has no angle', () => {
  const quarter = Math.PI / 2
  expect(divideCircle([1, 0, 3])).toEqual([
    { start: 0, end: quarter },
    { start: quarter, end: quarter },
    { start: quarter, end: 4 * quarter },
  ])
  expect(divideCircle([0, 0])).toEqual([
    { start: 0, end: 0 },
    { start: 0, end: 0 },
  ])
})

test('a sector ends in the middle, and one of a ring at its hole', () => {
  const [quarter, rest] = divideCircle([1, 3])
  expect(sectorPath(quarter!, 0, 100)).toBe('M0 -100A100 100 0 0 1 100 0L0 0Z')
  expect(sectorPath(rest!, 60, 100)).toBe('M100 0A100 100 0 1 1 0 -100L0 -60A60 60 0 1 0 60 0Z')
})

test('no line divides a full circle, though its angle is a little off', () => {
  for (const values of [[5], [0, 0.1, 0], [3e-7, 0]]) {
    const full = divideCircle(values).find(({ start, end }) => end > start)!
    const [there, back] = ['A9 9 0 1 1 0 9A9 9 0 1 1 0 -9', 'A5 5 0 1 0 0 5A5 5 0 1 0 0 -5']
    expect(sectorPath(full, 0, 9)).toBe(`M0 -9${there}Z`)
    expect(sectorPath(full, 5, 9)).toBe(`M0 -9${there}M0 -5${back}Z`)
  }
})

test('nearly all of a circle is drawn, and nearly nothing is an edge', () => {
  const [most, least] = divideCircle([1e9, 1])
  expect(sectorPath(most!, 0, 9)).toBe('M0 -9A9 9 0 1 1 0 9A9 9 0 1 1 0 -9L0 0Z')
  expect(sectorPath(least!, 0, 9)).toBe('M0 -9L0 0Z')
  expect(sectorPath(least!, 5, 9)).toBe('M0 -9L0 -5Z')
})

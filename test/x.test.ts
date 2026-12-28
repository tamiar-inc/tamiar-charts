import { expect, test } from 'bun:test'
import { parseDate } from '../src/core/date.ts'
import { resolveX } from '../src/core/x.ts'

test('reads ISO dates and nothing else', () => {
  expect(parseDate('2026-03')).toEqual({ time: Date.UTC(2026, 2, 1), precision: 'month' })
  expect(parseDate('2026-03-31')?.precision).toBe('day')
  expect(parseDate('2026-03-31T10:20:30.123Z')?.time).toBe(Date.UTC(2026, 2, 31, 10, 20, 30, 123))
  for (const text of ['2026-02-30', '2026-13', '2026-01-01T25:00', '2026', 'Jan 5', '2026-1-5']) {
    expect(parseDate(text), text).toBeNull()
  }
})

test('dates and numbers get distances, everything else is a category', () => {
  expect(resolveX('line', ['2026-01-01', '2026-01-02']).kind).toBe('time')
  expect(resolveX('line', [1, 5, 10])).toMatchObject({ kind: 'number', at: [1, 5, 10] })
  expect(resolveX('bar', [1, 5, 10])).toMatchObject({ kind: 'category', at: [0, 1, 2] })
  expect(resolveX('line', ['2026-01-01', 'later']).kind).toBe('category')
  expect(resolveX('line', [0, 1], 'date').kind).toBe('time')
  expect(resolveX('line', []).kind).toBe('category')
})

test('locates values inside the data only', () => {
  const dates = resolveX('line', ['2026-01-01', '2026-01-31'])
  expect(dates.locate('2026-01-15')).toBe(Date.UTC(2026, 0, 15))
  expect(dates.locate('2026-02-01')).toBeNull()
  expect(resolveX('bar', ['a', 'b']).locate('b')).toBe(1)
  expect(resolveX('bar', ['a', 'b']).locate('c')).toBeNull()
})

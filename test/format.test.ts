import { expect, test } from 'bun:test'
import { createValueScale } from '../src/core/scale.ts'
import {
  createFormatter,
  createXFormatter,
  formatChange,
  type ValueFormat,
} from '../src/core/format.ts'

const en = (format: ValueFormat) => createFormatter(format, 'en-US')

test('full values keep what matters', () => {
  const { full } = en('number')
  expect([0, -0, 1234.567, 0.001234, -5, 12_345_678].map(full)).toEqual([
    '0',
    '0',
    '1,234.57',
    '0.00123',
    '-5',
    '12,345,678',
  ])
  expect([1.2e18, 1.2e-7].map(full)).toEqual(['1.2E18', '1.2E-7'])
  expect(en('compact').full(1_284_302)).toBe('1.28M')
})

test('percent is a share, currency has its own decimals', () => {
  expect([0.25, 0.1234, 0.00012, 1.5].map(en('percent').full)).toEqual([
    '25%',
    '12.34%',
    '0.012%',
    '150%',
  ])
  expect([1200, 12.5, 0.004].map(en('currency:USD').full)).toEqual(['$1,200', '$12.50', '$0.004'])
  expect(en('currency:JPY').full(1200.4)).toBe('¥1,200')
  expect(createFormatter('currency:EUR', 'de-DE').full(12.5)).toBe('12,50\u00a0€')
})

test('durations are seconds', () => {
  expect([0, 0.25, 0.0042, 7.25, 59.96, 90, 3600, 93_784, -90].map(en('duration').full)).toEqual([
    '0s',
    '250ms',
    '4.2ms',
    '7.25s',
    '60s',
    '1m 30s',
    '1h',
    '1d 2h 3m 4s',
    '-1m 30s',
  ])
  expect(en('duration').short(93_784)).toBe('1d 2h')
})

test('ticks show their step and no more', () => {
  const ticks = (format: ValueFormat, step: number, values: number[]) =>
    values.map(en(format).ticks(step, Math.max(...values.map(Math.abs))))
  expect(ticks('number', 0.5, [0, 0.5, 1, 1.5])).toEqual(['0', '0.5', '1', '1.5'])
  expect(ticks('number', 200, [800, 1000, 1200])).toEqual(['800', '1,000', '1,200'])
  expect(ticks('number', 500_000, [0, 500_000, 1_500_000])).toEqual(['0', '500K', '1.5M'])
  expect(ticks('percent', 0.002, [0.99, 0.992, 1])).toEqual(['99%', '99.2%', '100%'])
  expect(ticks('currency:USD', 0.5, [0, 0.5, 1])).toEqual(['$0.00', '$0.50', '$1.00'])
  expect(ticks('duration', 1800, [0, 1800, 3600])).toEqual(['0s', '30m', '1h'])
})

test('a change is relative only where that means something', () => {
  const change = (value: number, previous: number, format: ValueFormat = 'number') =>
    formatChange(value, previous, format, 'en-US', 'pp')
  expect(change(48_200, 45_100)).toBe('+6.9%')
  expect(change(10, 40)).toBe('−75%')
  expect(change(100_001, 100_000)).toBe('+0.001%')
  expect(change(12, 0)).toBe('+12')
  expect(change(-5, 10)).toBe('−15')
  expect(change(5, -10)).toBe('+15')
  expect(change(0.0312, 0.0348, 'percent')).toBe('−0.36 pp')
  expect(change(7, 7)).toBe('0%')
})

test('x values: dates as written, years without separators', () => {
  const print = (x: (string | number)[], format?: Parameters<typeof createXFormatter>[1]) =>
    x.map(createXFormatter(x, format, 'en-US'))
  expect(print(['2026-01-05T23:30:00-08:00'])[0]).toMatch(/^Jan 5, 2026(,| at) 23:30$/)
  expect(print(['2026-01-05', '2026-02'])).toEqual(['Jan 5, 2026', 'Feb 2026'])
  expect(print([2024, 2025])).toEqual(['2024', '2025'])
  expect(print([1000, 2500])).toEqual(['1,000', '2,500'])
  expect(print([1850, 2000], 'year')).toEqual(['1850', '2000'])
  expect(print([0], 'date')[0]).toMatch(/^Jan 1, 1970(,| at) 00:00$/)
  expect(print(['Monday'])).toEqual(['Monday'])
})

test('no two ticks of an axis have the same label', () => {
  const labels = (low: number, high: number, format: ValueFormat) => {
    const options = { count: 5, format, fromZero: false, integers: false }
    const { ticks, step, domain } = createValueScale(low, high, options)
    return ticks.map(en(format).ticks(step, Math.max(...domain.map(Math.abs))))
  }
  expect(labels(0.0102, 0.0124, 'duration')).toEqual([
    '10ms',
    '10.5ms',
    '11ms',
    '11.5ms',
    '12ms',
    '12.5ms',
  ])
  expect(labels(3600, 3700, 'duration')).toEqual(['1h', '1h 30s', '1h 1m', '1h 1m 30s', '1h 2m'])
  expect(labels(59.2, 61.1, 'duration')).toEqual([
    '59s',
    '59.5s',
    '1m',
    '1m 0.5s',
    '1m 1s',
    '1m 1.5s',
  ])
  for (const format of ['number', 'compact', 'percent', 'duration', 'currency:USD'] as const) {
    for (const low of [0, 0.00123, 0.97, 59.9, 1234, 86_390, 1_234_500, 3.1e15]) {
      for (const share of [0.0004, 0.01, 0.2, 1]) {
        const found = labels(low, (low || 1) * (1 + share), format)
        expect(new Set(found).size, `${format} ${low} ${share}: ${found}`).toBe(found.length)
      }
    }
  }
})

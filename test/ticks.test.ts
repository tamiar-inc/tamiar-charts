import { expect, test } from 'bun:test'
import { days, months } from '../demo/story.ts'
import { parseDate } from '../src/core/date.ts'
import { categoryTicks, dateTicks, type Tick } from '../src/core/ticks.ts'
import { truncate } from '../src/core/measure.ts'

const measure = (text: string) => text.length * 6

const dates = (x: string[], length: number): string[] => {
  const parsed = x.map((text) => parseDate(text)!)
  const ticks = dateTicks(
    parsed.map(({ time }) => time),
    x.map((_, index) => (index / (x.length - 1)) * length),
    parsed[0]!.precision,
    length,
    'en-US',
    measure,
  )
  expectApart(ticks, length)
  return ticks.map((tick) => tick.label)
}

function expectApart(ticks: Tick[], length: number) {
  let end = -Infinity
  for (const { center, label } of ticks) {
    expect(center - measure(label) / 2).toBeGreaterThan(end)
    end = center + measure(label) / 2
    expect(end).toBeLessThanOrEqual(length + 0.001)
  }
}

test('dates are labeled at the start of the shortest period that fits', () => {
  expect(dates(days(7), 500)).toHaveLength(7)
  expect(dates(days(28), 500)).toEqual(['Jan 1', 'Jan 5', 'Jan 12', 'Jan 19', 'Jan 26'])
  expect(dates(days(365), 700).slice(0, 3)).toEqual(['Jan', 'Feb', 'Mar'])
  expect(dates(days(365), 200)).toEqual(['Jan', 'Apr', 'Jul', 'Oct'])
  expect(dates(months(24), 300)).toEqual(['Jan 2025', 'Jul', 'Jan 2026', 'Jul'])
  expect(dates(months(144, 2014), 300)).toEqual(['2014', '2016', '2018', '2020', '2022', '2024'])
})

test('labels never touch at any width', () => {
  for (let width = 60; width < 900; width += 17) {
    dates(days(10), width)
    dates(days(90), width)
    dates(months(18), width)
    dates(
      Array.from({ length: 72 }, (_, hour) => new Date(Date.UTC(2026, 0, 1, hour)).toISOString()),
      width,
    )
  }
})

test('categories are kept whole, then shortened, then thinned', () => {
  const names = Array.from({ length: 6 }, (_, index) => `${index}. category of all`)
  const ticks = (length: number) => {
    const slot = length / names.length
    const placed = categoryTicks(
      names.map((_, index) => (index + 0.5) * slot),
      names,
      slot,
      length,
      measure,
    )
    expectApart(placed, length)
    return placed.map((tick) => tick.label)
  }
  expect(ticks(900)).toEqual(names)
  expect(ticks(420)).toHaveLength(6)
  expect(ticks(420)[0]).toBe('0. catego…')
  expect(ticks(120).length).toBeLessThan(6)
})

test('names that are left out give their room to the others', () => {
  const ticks = (names: string[], length: number) => {
    const slot = length / names.length
    const placed = categoryTicks(
      names.map((_, index) => (index + 0.5) * slot),
      names,
      slot,
      length,
      measure,
    )
    expectApart(placed, length)
    return placed.map((tick) => tick.label)
  }
  const groups = Array.from({ length: 40 }, (_, index) => `Group number ${index + 1}`)
  for (let length = 240; length < 1200; length += 40) {
    const labels = ticks(groups, length)
    expect(labels.length, `${length}`).toBeGreaterThan(1)
    expect(new Set(labels).size).toBe(labels.length)
  }
  // Nothing tells these apart, so more of them are better than fewer.
  const same = groups.map((name) => `A name that begins as all the others do, for ${name}`)
  expect(ticks(same, 600).length).toBeGreaterThan(8)
})

test('truncation keeps whole characters', () => {
  expect(truncate('Umsatz', 100, measure)).toBe('Umsatz')
  expect(truncate('👍👍👍👍👍', 40, measure)).toBe('👍👍…')
  expect(truncate('long', 1, measure)).toBe('…')
})

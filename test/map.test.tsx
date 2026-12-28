// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'bun:test'
import { mapKind } from '../src/charts/map-chart.ts'
import { MapChart } from '../src/react/index.ts'
import { validate } from '../src/schema/index.ts'
import { world } from '../src/world/index.ts'
import { draw, only } from './draw.ts'

test('every country with borders is found at its middle, by its own code', () => {
  expect(world.countries.size).toBeGreaterThan(230)
  for (const [code, { path, x, y }] of world.countries) {
    expect(code).toMatch(/^[A-Z]{2}$/)
    if (path) expect(world.find(x, y), code).toBe(code)
  }
  for (const code of ['TW', 'CN', 'JP', 'XK']) expect(world.countries.get(code)!.path).toBeTruthy()
  // Too small for borders, but not left out.
  for (const code of ['HK', 'SG', 'MO', 'MT']) expect(world.countries.get(code)!.path).toBeNull()
  const names = new Intl.DisplayNames('en-US', { type: 'region' })
  expect(names.of('TW')).toBe('Taiwan')
})

const countries = [
  { code: 'US', value: 30 },
  { code: 'TW', value: 60 },
  { code: 'SG', value: 10 },
  { code: 'AQ', value: 5 },
]
const unmapped = [{ label: 'Unknown', value: 7 }]

test('small countries are points, and what has no place is listed', () => {
  const { model, drawing } = draw(mapKind(world), { countries, unmapped }, 300, 200)
  expect(model.notes).toEqual(['Not on the map: Antarctica 5, Unknown 7.'])
  expect(model.table().rows).toHaveLength(5)
  for (const index of [0, 1, 2]) {
    const { x, y } = drawing.anchor({ index, series: 0 })
    expect(drawing.find(x, y)).toEqual({ index, series: 0 })
  }
  // Two points, each with a background, a shade and an edge.
  expect(
    only(drawing.marks, 'path')
      .slice(-6)
      .every(({ path }) => path.startsWith('M4 0A')),
  ).toBe(true)
  const [states] = only(drawing.marks, 'path').filter(({ opacity }) => opacity)
  expect(states!.scale).toBeCloseTo(300 / world.size.width)
  expect(drawing.find(1, 1)).toBeNull()
})

test('the data is there before the borders are', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => root.render(<MapChart title="Signups" countries={countries} />))
  await act(async () => container.querySelector<HTMLElement>('.tc-tool')!.click())
  expect(container.querySelector('tbody')!.textContent).toContain('Taiwan60')
  await act(async () => root.unmount())
})

test('countries have a code of their own', () => {
  const errors = (...codes: string[]) => {
    const result = validate({ type: 'map', countries: codes.map((code) => ({ code, value: 1 })) })
    return result.ok ? [] : result.errors
  }
  expect(errors('TW', 'JP')).toEqual([])
  expect(errors('Taiwan')).toMatchObject([
    { path: 'countries[0].code', fix: expect.stringMatching(/alpha-2 .* unmapped/) },
  ])
  expect(errors('UK')).toMatchObject([{ fix: 'Use GB.' }])
  expect(errors('TW', 'TW')).toMatchObject([{ path: 'countries[1].code' }])
})

test('a country is selected by its code', () => {
  const { model } = draw(mapKind(world), { countries, unmapped })
  expect(model.select({ index: 1, series: 0 })).toEqual({ code: 'TW', value: 60 })
})

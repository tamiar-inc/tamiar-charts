// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { parsePartialJson } from '../demo/partial-json.ts'
import { stories } from '../demo/stories.ts'
import {
  AreaChart,
  BarChart,
  Chart,
  type ChartProps,
  ChartProvider,
  LineChart,
  NumberChart,
} from '../src/index.ts'

let root: Root
let container: HTMLElement
let logged: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
  logged = vi.spyOn(console, 'error')
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  expect(logged).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const render = (node: ReactNode) => act(async () => root.render(node))
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const press = (key: string) =>
  act(async () => {
    container
      .querySelector('.tc-canvas')!
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })

const basic = {
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
}

test('draws every story without an error in the console', async () => {
  for (const list of Object.values(stories)) {
    for (const { name, chart } of list) {
      await render(<Chart {...chart} />)
      expect(container.querySelector('figure'), name).not.toBeNull()
      const broken = name === 'invalid' || name === 'error'
      expect(container.querySelector('[role=alert]') !== null, `${chart.type}: ${name}`).toBe(
        broken,
      )
    }
  }
})

test('prefixes of a streamed spec render, and never as an error', async () => {
  for (const list of Object.values(stories)) {
    const { chart } = list[0]!
    const json = JSON.stringify(chart)
    const step = Math.max(1, Math.floor(json.length / 50))
    let drawn = 0
    for (let end = 1; end <= json.length; end += step) {
      const partial = (parsePartialJson(json.slice(0, end)) ?? {}) as ChartProps
      await render(<Chart {...partial} loading />)
      expect(container.querySelector('[role=alert]'), json.slice(0, end)).toBeNull()
      // Marks only ever get more.
      const marks = container.querySelectorAll('.tc-bar, .tc-marker, .tc-line').length
      if (chart.type === 'bar') expect(marks).toBeGreaterThanOrEqual(drawn)
      drawn = marks
    }
  }
})

test('a value that may be cut off is held back while loading', async () => {
  const cut = { x: ['a', 'b', 'c'], series: [{ name: 's', values: [1200, 12] }] }
  await render(<BarChart {...cut} loading />)
  expect(container.querySelectorAll('.tc-bar')).toHaveLength(1)
  await render(<BarChart {...cut} title="Orders" />)
  expect(container.querySelectorAll('.tc-bar')).toHaveLength(2)
  expect(texts('.tc-note')).toEqual(['s has 2 of 3 values.'])
})

test('a number that may be cut off is held back, but not one that was shown', async () => {
  const cut = (props: object) => <Chart {...({ type: 'number', ...props } as ChartProps)} loading />
  await render(cut({ title: 'MRR', value: 4 }))
  expect(texts('.tc-number')).toEqual([])
  await render(cut({ title: 'MRR', value: 48_200, previous: 4 }))
  expect(texts('.tc-number')).toEqual(['48,200'])
  await render(cut({ value: 48_200, previous: 45_100, trend: [1, 2, 9] }))
  expect(texts('.tc-note')).toEqual(['Low 1 · High 2'])

  await render(<NumberChart title="MRR" value={48_200} />)
  await render(<NumberChart title="MRR" value={48_200} loading />)
  expect(texts('.tc-number')).toEqual(['48,200'])
  await render(<NumberChart title="MRR" value={51} loading />)
  expect(texts('.tc-number')).toEqual([])
})

test('the height of a streamed chart is the default or the final one', async () => {
  const minHeight = () => container.querySelector('figure')!.style.minHeight
  const json = JSON.stringify({ ...basic, height: 1000 })
  const seen = new Set<string>()
  for (let end = 1; end <= json.length; end++) {
    const partial = parsePartialJson(json.slice(0, end)) as Parameters<typeof LineChart>[0]
    await render(<LineChart {...partial} loading />)
    seen.add(minHeight())
  }
  await render(<LineChart {...basic} height={1000} />)
  seen.add(minHeight())
  expect([...seen]).toEqual(['320px', '1000px'])
})

test('a height given from the start holds while loading', async () => {
  await render(<LineChart {...({} as typeof basic)} height={200} loading />)
  expect(container.querySelector('figure')!.style.minHeight).toBe('200px')
  await render(<LineChart {...basic} height={200} loading />)
  expect(container.querySelector('figure')!.style.minHeight).toBe('200px')
})

test('values without x are an error once loading ends', async () => {
  const props = { series: basic.series } as typeof basic
  await render(<LineChart {...props} loading />)
  expect(container.querySelector('[role=alert]')).toBeNull()
  await render(<LineChart {...props} />)
  expect(texts('[role=alert] span')[0]).toMatch(/^x is missing\. Give one x per value/)
  await render(<LineChart {...basic} x={[]} />)
  expect(texts('[role=alert] span')[0]).toMatch(/^x is \[\]\./)
})

test('names that begin alike can be streamed', async () => {
  const json = JSON.stringify({
    x: ['a'],
    series: ['Pro', 'Pro Plus'].map((name) => ({ name, values: [1] })),
  })
  for (const Type of [LineChart, BarChart, AreaChart]) {
    for (let end = 1; end <= json.length; end++) {
      const partial = parsePartialJson(json.slice(0, end)) as Parameters<typeof LineChart>[0]
      await render(<Type {...partial} loading />)
    }
    expect(texts('.tc-legend li')).toEqual(['Pro', 'Pro Plus'])
  }
})

test('an unknown type does not hide the error and actions of the host', async () => {
  const props = { title: 'Orders', error: 'The request timed out' } as unknown as ChartProps
  await render(<Chart {...props} actions={<button type="button">Retry</button>} />)
  expect(texts('[role=alert]')).toEqual(['The request timed out'])
  expect(texts('.tc-title')).toEqual(['Orders'])
  expect(texts('button')).toEqual(['Retry'])
})

test('keeps drawn data while it loads again', async () => {
  await render(<LineChart {...basic} loading />)
  expect(container.querySelector('figure')!.getAttribute('aria-busy')).toBe('true')
  expect(container.querySelectorAll('.tc-series')).toHaveLength(2)
})

test('garbage shows a reason instead of throwing', async () => {
  const garbage: unknown[] = [
    {},
    { type: 'pie' },
    { type: 'line', x: 5, series: 'no' },
    { type: 'line', x: [null, {}], series: [null, 1, { values: 'x' }] },
    { type: 'bar', x: ['a'], series: [{ name: 's', values: [Number.NaN] }], references: [3] },
    { type: 'area', ...basic, height: -1, colors: [], format: {}, incomplete: 1.5 },
    { type: 'number', value: 'many', trend: 7 },
  ]
  for (const props of garbage) {
    await render(<Chart {...(props as ChartProps)} />)
    expect(container.querySelector('[role=alert]'), JSON.stringify(props)).not.toBeNull()
    await render(<Chart {...(props as ChartProps)} loading />)
    expect(container.querySelector('[role=alert]'), JSON.stringify(props)).toBeNull()
  }
})

test('a chart that throws is contained and recovers with new props', async () => {
  const thrown = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function () {
    throw new Error('No formats here')
  })
  logged.mockImplementation(() => {})
  await render(<NumberChart value={123} locale="fr-CA" />)
  expect(texts('[role=alert]')).toEqual(['No formats here'])
  thrown.mockRestore()
  await render(<NumberChart value={123} locale="fr-CA" />)
  expect(texts('.tc-number strong')).toEqual(['123'])
  logged.mockClear()
})

test('the keyboard walks x and series, and selects', async () => {
  const onSelect = vi.fn()
  await render(<LineChart {...basic} title="Visits" onSelect={onSelect} />)
  const plot = container.querySelector('.tc-canvas')!
  expect(plot.getAttribute('tabindex')).toBe('0')
  expect(plot.getAttribute('aria-label')).toMatch(/^Visits\. Line chart\. Mon – Wed\. Web: from 1/)
  const status = () => texts('[role=status]')[0]

  await press('ArrowRight')
  expect(status()).toBe('Mon. Web 1. App 4')
  await press('ArrowRight')
  expect(status()).toBe('Tue. Web No data. App 5')
  await press('ArrowDown')
  expect(status()).toBe('Tue. App 5. Web No data')
  await press('Enter')
  expect(onSelect).toHaveBeenCalledWith({ x: 'Tue', series: 'App', value: 5 })
  await press('End')
  await press('ArrowRight')
  expect(status()).toBe('Wed. App 6. Web 3')
  await press('Escape')
  expect(status()).toBe('')
})

test('an active place that data no longer has is dropped', async () => {
  await render(<LineChart {...basic} />)
  await press('End')
  await render(<LineChart x={['Mon']} series={[{ name: 'Web', values: [1] }]} />)
  expect(container.querySelector('.tc-tooltip')).toBeNull()
})

test('the legend brings a series forward', async () => {
  await render(<LineChart {...basic} />)
  const button = container.querySelector<HTMLElement>('.tc-legend button')!
  await act(async () => button.click())
  expect(button.getAttribute('aria-pressed')).toBe('true')
  expect(container.querySelectorAll('.tc-dimmed')).toHaveLength(1)
  await act(async () => button.click())
  expect(container.querySelectorAll('.tc-dimmed')).toHaveLength(0)
})

test('the legend shows when it says something new', async () => {
  const one = { x: ['a', 'b'], series: [{ name: 'Web', values: [1, 2] }] }
  await render(<LineChart {...one} title="Web" />)
  expect(texts('.tc-legend li')).toEqual([])
  await render(<LineChart {...one} />)
  expect(texts('.tc-legend li')).toEqual(['Web'])
  await render(<LineChart {...one} title="Web" incomplete={1} />)
  expect(texts('.tc-legend li')).toEqual(['Web', 'Incomplete'])
  await render(<LineChart {...basic} legend={false} />)
  expect(texts('.tc-legend li')).toEqual([])
})

test('a truncated axis says so, bars have none', async () => {
  const close = { x: ['a', 'b'], series: [{ name: 's', values: [97, 99] }], title: 't' }
  await render(<LineChart {...close} />)
  expect(texts('.tc-note')).toEqual(['The axis starts at 97, not at 0.'])
  await render(<BarChart {...close} />)
  expect(texts('.tc-note')).toEqual([])
})

test('the provider sets language and words', async () => {
  await render(
    <ChartProvider locale="de-DE" text={{ empty: 'Keine Daten' }}>
      <NumberChart value={1234.5} />
      <LineChart x={[]} series={[]} />
      <NumberChart value={1234.5} locale="en-US" />
      <NumberChart value={1234.5} locale="not a locale" />
    </ChartProvider>,
  )
  expect(texts('.tc-number strong')).toEqual(['1.234,5', '1,234.5', '1,234.5'])
  expect(texts('.tc-state')).toEqual(['Keine Daten'])
})

test('renders on a server, with the plot left for the browser', () => {
  const html = renderToString(<LineChart {...basic} title="Visits" />)
  expect(html).toContain('Visits')
  expect(html).toContain('min-height:320px')
  expect(html).not.toContain('tc-canvas')
})

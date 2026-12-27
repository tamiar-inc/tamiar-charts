// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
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
  TableChart,
  trimPartialSpec,
} from '../src/index.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

let root: Root
let container: HTMLElement
let logged: ReturnType<typeof vi.spyOn>
let drawn: Drawn[]

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
  const canvas = recordedContext()
  drawn = canvas.drawn
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas.context as never)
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
/** What was painted since the last time. */
const painted = () => drawn.splice(0)
const press = (key: string) =>
  act(async () => {
    container
      .querySelector('.tc-surface')!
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
    let marks = 0
    for (let end = 1; end <= json.length; end += step) {
      const partial = parsePartialJson(json.slice(0, end)) as ChartProps
      await render(<Chart {...trimPartialSpec(partial)} loading />)
      expect(container.querySelector('[role=alert]'), json.slice(0, end)).toBeNull()
      // Nothing new, nothing painted; and bars only ever get more.
      const bars = painted().filter(({ steps }) => steps[0]?.[0] === 'roundRect').length
      if (chart.type === 'bar' && bars > 0) {
        expect(bars).toBeGreaterThanOrEqual(marks)
        marks = bars
      }
    }
    if (chart.type === 'bar') expect(marks).toBeGreaterThan(5)
  }
})

test('no part of any story is drawn at a place that is not a number', async () => {
  for (const list of Object.values(stories)) {
    for (const { name, chart } of list) {
      const json = JSON.stringify(chart)
      for (const share of [0.3, 0.6, 0.9, 1]) {
        const partial = parsePartialJson(json.slice(0, json.length * share)) as ChartProps
        const props = share < 1 ? { ...trimPartialSpec(partial), loading: true } : chart
        await render(<Chart {...(props as ChartProps)} />)
        for (const { steps, transform } of painted()) {
          const numbers = [...steps.flat(), ...transform].filter((step) => typeof step === 'number')
          expect(numbers.every(Number.isFinite), `${chart.type}: ${name}`).toBe(true)
        }
        expect(container.innerHTML, `${chart.type}: ${name}`).not.toMatch(/NaN|Infinity|undefined/)
      }
    }
  }
})

test('a streamed number shows its value or waits, wherever the props of the host stand', async () => {
  const json = JSON.stringify({ title: 'MRR', value: 48_200, previous: 45_100, trend: [1, 20] })
  const host = { height: 176, loading: true }
  for (const hostFirst of [true, false]) {
    const seen = new Set<string>()
    for (let end = 1; end < json.length; end++) {
      const partial = trimPartialSpec(parsePartialJson(json.slice(0, end))) as { value: number }
      await render(
        hostFirst ? <NumberChart {...host} {...partial} /> : <NumberChart {...partial} {...host} />,
      )
      for (const text of texts('.tc-number, .tc-note')) seen.add(text)
      expect(container.querySelector('figure')!.style.minHeight).toBe('176px')
    }
    expect([...seen]).toEqual(['48,200', '48,200+6.9%Previous period 45,100', 'Low 1 · High 1'])
  }
})

test('complete data looks the same while it loads again', async () => {
  const markup = () => {
    const figure = container.querySelector('figure')!.cloneNode(true) as HTMLElement
    figure.querySelector('.tc-loading')?.remove()
    figure.removeAttribute('aria-busy')
    return figure.outerHTML
  }
  for (const list of Object.values(stories)) {
    for (const { name, chart } of list) {
      if (['empty', 'loading', 'error', 'invalid'].includes(name)) continue
      await render(<Chart {...chart} />)
      const before = markup()
      await render(<Chart {...chart} loading />)
      expect(container.querySelector('.tc-loading'), name).not.toBeNull()
      expect(markup(), `${chart.type}: ${name}`).toBe(before)
    }
  }
})

test('an option in place of an unset one is a change', async () => {
  const line = { x: ['a', 'b'], series: [{ name: 's', values: [1, 2] }] }
  await render(<LineChart {...line} title={undefined} />)
  await render(<LineChart {...line} cumulative />)
  await act(async () => container.querySelector<HTMLElement>('.tc-tool')!.click())
  expect(texts('tbody td')).toEqual(['1', '3'])
})

test('new data shows at once, also while loading', async () => {
  await render(<NumberChart value={48_200} />)
  await render(<NumberChart value={51} loading />)
  expect(texts('.tc-number')).toEqual(['51'])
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
      await render(<Type {...trimPartialSpec(partial)} loading />)
    }
    await render(<Type {...(JSON.parse(json) as Parameters<typeof LineChart>[0])} />)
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
  expect(painted().filter(({ by, lineWidth }) => by === 'stroke' && lineWidth === 2)).toHaveLength(
    2,
  )
})

test('garbage shows a reason instead of throwing, also while loading', async () => {
  const garbage: unknown[] = [
    { type: 'gauge' },
    { type: 'pie', parts: 'many' },
    { type: 'donut', total: 1, parts: [{ label: 'a', value: 2 }, null, 3] },
    { type: 'proportion', additive: 'no', parts: [{ label: {}, value: '4' }] },
    {
      type: 'funnel',
      steps: [
        { label: 'a', value: 1 },
        { label: 'a', value: 2 },
      ],
    },
    { type: 'scatter', series: [{ name: 's', points: [null, { x: '1', y: {} }] }] },
    { type: 'box', boxes: [{ label: 'a', min: 3, q1: 2, median: 1, q3: 0, max: -1 }] },
    { type: 'heatmap', x: [[]], y: {}, values: [1, 'a', [true]] },
    { type: 'retention', x: ['a', -1], series: [{ name: 1, size: 'x', values: [{}] }] },
    { type: 'retention-curve', x: 1, series: [{ name: 'a', size: -4 }] },
    { type: 'path', nodes: [null, { id: 3 }], links: [{ source: 1 }, 'a'] },
    { type: 'journey', nodes: { a: 1 }, links: 4 },
    { type: 'tree', nodes: [{ id: 'a', format: 'usd', status: 2 }], links: [[]] },
    { type: 'graph', nodes: [{ id: 'a', value: 'x', label: [] }], links: [{ kind: 'x' }] },
    { type: 'table', columns: ['a', { label: 1 }], rows: [1, [{}]] },
    { type: 'histogram', bins: { from: 1 } },
    { type: 'lifecycle', x: ['a'], series: [{ name: 'gone', values: [1] }] },
    { type: 'stickiness', x: [0], series: [], interval: 3 },
    { type: 'line', x: 5, series: 'no' },
    { type: 'line', x: [null, {}], series: [null, 1, { values: 'x' }] },
    { type: 'bar', x: ['a'], series: [{ name: 's', values: [Number.NaN] }], references: [3] },
    { type: 'area', ...basic, height: -1, colors: [], format: {}, incomplete: 1.5 },
    { type: 'number', value: 'many', trend: 7 },
  ]
  for (const props of garbage) {
    await render(<Chart {...(props as ChartProps)} />)
    expect(container.querySelector('[role=alert]'), JSON.stringify(props)).not.toBeNull()
    const reason = texts('[role=alert]')
    await render(<Chart {...(props as ChartProps)} loading />)
    expect(texts('[role=alert]').join(), JSON.stringify(props)).toContain('This chart cannot')
    if ((props as ChartProps).type !== 'line') expect(texts('[role=alert]')).toEqual(reason)
  }
  await render(<Chart {...({} as ChartProps)} loading />)
  expect(texts('[role=alert]')).toEqual([])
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
  const plot = container.querySelector('.tc-surface')!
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
  painted()
  await act(async () => button.click())
  expect(button.getAttribute('aria-pressed')).toBe('true')
  const lines = () =>
    painted()
      .filter(({ by, lineWidth }) => by === 'stroke' && lineWidth === 2)
      .map(({ alpha }) => alpha)
  expect(lines()).toEqual([1, 0.15])
  await act(async () => button.click())
  expect(lines()).toEqual([1, 1])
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

test('no chart is lower with data than without, or lower with an error', async () => {
  const height = () => parseInt(container.querySelector('figure')!.style.minHeight)
  for (const list of Object.values(stories)) {
    const { chart } = list[0]!
    if (chart.type === 'number' || chart.height) continue
    const json = JSON.stringify(chart)
    const { type } = chart
    await render(<Chart {...({ type } as ChartProps)} loading />)
    let before = height()
    const least = before
    expect(least, type).toBeGreaterThan(100)
    for (const share of [0.3, 0.6, 0.9, 1]) {
      const partial = parsePartialJson(json.slice(0, json.length * share)) as ChartProps
      await render(
        <Chart {...(share < 1 ? trimPartialSpec(partial) : chart)} loading={share < 1} />,
      )
      expect(height(), type).toBeGreaterThanOrEqual(before)
      before = height()
    }
    await render(<Chart {...chart} error="No" />)
    expect(height(), type).toBe(least)
  }
})

test('a table prints numbers, dates and gaps, and aligns by what a column has', async () => {
  await render(
    <TableChart
      columns={[{ label: 'Page' }, { label: 'Changed' }, { label: 'Share', format: 'percent' }]}
      rows={[
        ['/', '2026-01-02', 0.5],
        ['/docs', null, null],
      ]}
    />,
  )
  expect(texts('th, td').join(' | ')).toBe(
    'Page | Changed | Share | / | Jan 2, 2026 | 50% | /docs | – | –',
  )
  expect(texts('.tc-text')).toEqual(['Changed', 'Jan 2, 2026', '–'])
  // It is the table already.
  expect(texts('button')).toEqual([])
})

test('paints once per change of the data, and not for the pointer', async () => {
  const spec = () => structuredClone(basic)
  const App = ({ data = spec() }) => <LineChart {...data} onSelect={() => {}} />
  await render(<App />)
  expect(painted()).not.toEqual([])
  await render(<App />)
  const plot = container.querySelector('.tc-surface')!
  await act(async () => {
    const at = { clientX: 200, clientY: 50, bubbles: true }
    plot.dispatchEvent(new PointerEvent('pointermove', { ...at, pointerType: 'mouse' }))
  })
  expect(container.querySelector('.tc-tooltip')).not.toBeNull()
  await press('ArrowRight')
  expect(painted()).toEqual([])
  await render(<App data={{ ...spec(), x: ['Mon', 'Tue', 'Thu'] }} />)
  expect(painted()).not.toEqual([])
})

test('follows a pixel ratio that only a resize tells of', async () => {
  await render(<LineChart {...basic} />)
  const width = () => container.querySelector('canvas')!.width
  expect(width()).toBe(500)
  vi.stubGlobal('devicePixelRatio', 2.5)
  await act(async () => window.dispatchEvent(new Event('resize')))
  expect(width()).toBe(1250)
})

test('a chart off the screen is painted when it comes near, or for print', async () => {
  let arrive = () => {}
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        arrive = () => notify([{ isIntersecting: true }])
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 5000, 500, 260),
  )
  await render(<LineChart {...basic} />)
  expect(texts('.tc-axis text')).toContain('Mon')
  expect(painted()).toEqual([])
  arrive()
  expect(painted()).not.toEqual([])
  window.dispatchEvent(new Event('beforeprint'))
  const width = () => container.querySelector('canvas')!.width
  expect([painted().length > 0, width()]).toEqual([true, 2000])
  window.dispatchEvent(new Event('afterprint'))
  expect([painted().length > 0, width()]).toEqual([true, 500])
})

test('a server sends the title, summary, legend and data', () => {
  const html = renderToString(<LineChart {...basic} title="Visits" />)
  expect(html).toContain('min-height:320px')
  expect(html).not.toContain('<canvas')
  const page = new DOMParser().parseFromString(html, 'text/html')
  const read = (selector: string) =>
    [...page.querySelectorAll(selector)].map((node) => node.textContent)
  expect(read('.tc-title')).toEqual(['Visits'])
  expect(read('.tc-legend li')).toEqual(['Web', 'App'])
  expect(read('.tc-hidden')[0]).toMatch(/^Line chart\. Mon – Wed\. Web: from 1 to 3/)
  expect(html).toMatch(/<noscript>.*<th scope="row" title="Tue">Tue<\/th><td>–<\/td><td>5<\/td>/)

  const number = renderToString(<NumberChart value={3} trend={[1, 3]} x={['a', 'b']} />)
  expect(number).toMatch(/Low 1 · High 3/)
  expect(number).toMatch(/<noscript>.*<th scope="row" title="b">b<\/th><td>3<\/td>/)
})

test('the page from a server is taken over without a mismatch', async () => {
  const chart = <LineChart {...basic} title="Visits" />
  await act(async () => root.unmount())
  container.innerHTML = renderToString(chart)
  await act(async () => {
    root = hydrateRoot(container, chart)
  })
  expect(container.querySelector('canvas')).not.toBeNull()
  expect(container.querySelector('noscript')).toBeNull()
})

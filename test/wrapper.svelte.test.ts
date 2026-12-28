// @vitest-environment happy-dom
import { type Component, createRawSnippet, flushSync, mount, unmount } from 'svelte'
import { afterEach, beforeEach, expect, test, vi } from 'bun:test'
import {
  Chart,
  type ChartProps,
  ChartProvider,
  LineChart,
  type LineChartProps,
  ScatterChart,
} from '../src/svelte/index.ts'
import type { HexColor } from '../src/core/theme.ts'
import { countListeners, fakeObserver } from './listening.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'
import Fading from './svelte/fading.svelte'
import Menu from './svelte/menu.svelte'

/* What is special to Svelte. What all frameworks do is in frameworks.test.ts. */

const line = (): LineChartProps => ({
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
})

let container: HTMLElement
let shown: object[]
let drawn: Drawn[]
let logged: ReturnType<typeof vi.spyOn>[]
let observing: (() => void)[]
let listening: () => string[]

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
  const canvas = recordedContext()
  drawn = canvas.drawn
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas.context as never)
  logged = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  observing = []
  vi.stubGlobal('ResizeObserver', fakeObserver(observing))
  vi.stubGlobal('IntersectionObserver', fakeObserver(observing))
  listening = countListeners({ window })
  container = document.body.appendChild(document.createElement('div'))
  shown = []
})

afterEach(async () => {
  await Promise.all(shown.map((page) => unmount(page)))
  const left = container.textContent
  const messages = logged.flatMap(({ mock }) => mock.calls)
  const stillListening = listening()
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  expect(left).toBe('')
  expect([stillListening, observing]).toEqual([[], []])
  expect(messages).toEqual([])
})

function show<Props extends object>(component: Component<Props>, props: NoInfer<Props>) {
  shown.push(mount(component as Component<object>, { target: container, props }))
  flushSync()
}

const find = (selector: string) => container.querySelector<HTMLElement>(selector)!
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const press = (key: string) =>
  find('.tc-surface').dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
const isIdle = () => expect([listening(), observing]).toEqual([[], []])

test('a class is on the chart, as Svelte writes it', () => {
  const props: LineChartProps = $state({ ...line(), className: 'own', class: 'wide' })
  show(LineChart, props)
  expect(find('figure').className).toBe('tc own wide')
  props.class = ['wide', { on: true, off: false }, false, ['deep']]
  flushSync()
  expect(find('figure').className).toBe('tc own wide on deep')
  expect(find('.tc-host').className).toBe('tc-host')
  delete props.class
  delete props.className
  flushSync()
  expect(find('figure').className).toBe('tc')
})

test('sees what changes inside of state, wherever it is', () => {
  const deep = $state(line())
  const rows = $state([
    { day: 'Mon', visits: 1 },
    { day: 'Tue', visits: 2 },
  ])
  const goal = $state({ label: 'Goal', value: 3 })
  const points = $state([
    { x: 1, y: 2 },
    { x: 3, y: 4 },
  ])
  // As the compiler makes props of what is in a template.
  show(LineChart, {
    get x() {
      return deep.x
    },
    get series() {
      return deep.series
    },
  })
  show(LineChart, {
    get x() {
      return rows.map(({ day }) => day)
    },
    get series() {
      return [{ name: 's', values: rows.map(({ visits }) => visits) }]
    },
    references: [goal],
  })
  // A plain array of points that are state.
  show(ScatterChart, {
    get series() {
      return [{ name: 's', points: points.filter(({ x }) => x < 9) }]
    },
  })
  const edits = [
    () => deep.series[0]!.values.splice(1, 1, 2),
    () => rows.push({ day: 'Wed', visits: 3 }),
    () => (rows[0]!.visits = 9),
    () => (goal.value = 5),
    () => (points[0]!.y = 7),
    () => points.push({ x: 5, y: 5 }),
  ]
  for (const edit of edits) {
    drawn.splice(0)
    edit()
    flushSync()
    expect(drawn, String(edit)).not.toEqual([])
  }
  deep.series[0]!.name = 'Site'
  flushSync()
  expect(texts('.tc-legend')[0]).toContain('Site')
})

test('raw state has to be replaced', () => {
  let data = $state.raw(line())
  show(LineChart, {
    get x() {
      return data.x
    },
    get series() {
      return data.series
    },
  })
  drawn.splice(0)
  const act = (edit: () => void) => flushSync(edit)
  act(() => (data.series[0]!.values[0] = 9))
  expect(drawn).toEqual([])
  act(() => (data = { ...data, series: [{ name: 'Web', values: [9, 9, 9] }] }))
  expect(drawn).not.toEqual([])
})

test('data that contains itself is an error, not the end of the page', () => {
  const series: unknown[] = $state([])
  series.push(series, series, series)
  show(LineChart, { x: [1], series: series as LineChartProps['series'] })
  expect(texts('[role=alert]')[0]).toMatch(/circular|cyclic/)
  expect(logged[0]).toHaveBeenCalledTimes(1)
  logged[0]!.mockClear()
})

test('a provider sees changes inside of its theme and words', () => {
  const config = $state({
    theme: {
      color1: '#111111' as HexColor,
      color2: { light: '#111111' as HexColor, dark: '#eeeeee' as HexColor },
    },
    text: { showTable: 'Table' },
  })
  const children = createRawSnippet(() => ({
    render: () => '<div></div>',
    setup: (target) => {
      const chart = mount(LineChart, { target, props: line() })
      return () => void unmount(chart)
    },
  }))
  show(ChartProvider, {
    get theme() {
      return config.theme
    },
    get text() {
      return config.text
    },
    children,
  })
  const { style } = find('figure')
  config.theme.color1 = '#222222'
  config.theme.color2.light = '#333333'
  config.text.showTable = 'Tabelle'
  flushSync()
  expect(style.getPropertyValue('--tc-c1')).toBe('#222222')
  expect(style.getPropertyValue('--tc-c2')).toBe('light-dark(#333333, #eeeeee)')
  expect(find('.tc-tool').title).toBe('Tabelle')
})

test('actions are a part of the page they are written in', async () => {
  const data: LineChartProps = $state(line())
  const onclick = vi.fn()
  show(Menu, { data, onclick })
  const item = find('.tc-actions .menu-item')
  item.click()
  data.title = 'New'
  flushSync()
  expect(find('.tc-actions .menu-item')).toBe(item)
  item.click()
  flushSync()
  expect(texts('output')).toEqual(['2'])
  find('.tc-actions button:last-child').click()
  expect(onclick).toHaveBeenCalledTimes(1)
})

test('a chart in an element that fades out works until it is gone', async () => {
  const state = $state({ isShown: true })
  // What transitions need of a browser.
  let finish = () => {}
  const animate = vi.fn(() => ({
    cancel: () => {},
    effect: null,
    set onfinish(act: () => void) {
      finish = act
    },
  }))
  Object.assign(Element.prototype, { animate })
  show(Fading, { data: line(), state })
  finish()
  expect(find('figure').style.colorScheme).toBe('dark')
  state.isShown = false
  flushSync()
  press('ArrowRight')
  expect(texts('.tc-tooltip-title')).toEqual(['Mon'])
  for (let step = 0; step < 3; step++) finish()
  flushSync()
  expect(container.querySelector('figure')).toBeNull()
  isIdle()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

test('a listener can remove the chart', async () => {
  const onselect = vi.fn(() => void unmount(shown.pop()!))
  show(LineChart, { ...line(), onselect })
  press('ArrowRight')
  press('Enter')
  await vi.waitFor(() => expect(find('figure')).toBeNull())
  expect(onselect.mock.calls).toEqual([[{ x: 'Mon', series: 'Web', value: 1 }]])
  isIdle()
})

test('another type in place, and what is no type', () => {
  let spec = $state.raw({ type: 'gauge' } as unknown as ChartProps)
  show(
    Chart,
    new Proxy({} as ChartProps, {
      get: (_, key) => Reflect.get(spec, key),
      has: (_, key) => key in spec,
      ownKeys: () => Object.keys(spec),
      getOwnPropertyDescriptor: (_, key) => Object.getOwnPropertyDescriptor(spec, key),
    }),
  )
  expect(texts('[role=alert] span')[0]).toMatch(/^type is "gauge"\. Use one of line, area/)
  spec = { type: 'line', ...line() }
  flushSync()
  expect(find('canvas')).not.toBeNull()
  drawn.splice(0)
  spec = { type: 'pie', parts: [{ label: 'a', value: 1 }] }
  flushSync()
  expect([texts('[role=alert]'), texts('.tc-axis')]).toEqual([[], []])
  expect(drawn).not.toEqual([])
})

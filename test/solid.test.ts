// @vitest-environment happy-dom
import { dynamic, type JSX, render } from '@solidjs/web'
import {
  createComponent,
  createContext,
  createMemo,
  createSignal,
  createStore,
  flush,
  Loading,
  merge,
  useContext,
} from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'bun:test'
import type { Theme } from '../src/index.ts'
import {
  Chart,
  type ChartProps,
  ChartProvider,
  LineChart,
  type LineChartProps,
  ScatterChart,
} from '../src/solid/index.ts'
import { countListeners, fakeObserver } from './listening.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

/* What is special to Solid. What all frameworks do is in frameworks.test.ts. */

const line = (): LineChartProps => ({
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
})

let container: HTMLElement
let unmount: (() => void) | null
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
  unmount = null
})

afterEach(() => {
  unmount?.()
  const left = container.innerHTML
  const messages = logged.flatMap(({ mock }) => mock.calls)
  const stillListening = listening()
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  expect(left).toBe('')
  expect([stillListening, observing]).toEqual([[], []])
  expect(messages).toEqual([])
})

function show(page: () => JSX.Element) {
  unmount = render(page, container)
  flush()
}

/** As the event of a user. */
function act(cause: () => void) {
  cause()
  flush()
}

const find = (selector: string) => container.querySelector<HTMLElement>(selector)!
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const press = (key: string) =>
  find('.tc-surface').dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
const isIdle = () => expect([listening(), observing]).toEqual([[], []])

test('a class is on the chart, as Solid writes it', () => {
  const [className, setClass] = createSignal<JSX.ClassValue>('wide')
  show(() =>
    createComponent(LineChart, {
      ...line(),
      className: 'own',
      get class() {
        return className()
      },
    }),
  )
  expect(find('figure').className).toBe('tc own wide')
  act(() => setClass(['wide', { on: true, off: false }]))
  expect(find('figure').className).toBe('tc own wide on')
  expect(find('.tc-host').className).toBe('tc-host')
})

test('sees what changes inside of stores, wherever they are', () => {
  const [state, setState] = createStore({
    line: line(),
    rows: [
      { day: 'Mon', visits: 1 },
      { day: 'Tue', visits: 2 },
    ],
    goal: { label: 'Goal', value: 3 },
    points: [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ],
  })
  show(() => [
    createComponent(
      LineChart,
      merge(() => state.line),
    ),
    createComponent(LineChart, {
      get x() {
        return state.rows.map(({ day }) => day)
      },
      get series() {
        return [{ name: 's', values: state.rows.map(({ visits }) => visits) }]
      },
      references: [state.goal],
    }),
    // A plain array of points in the store.
    createComponent(ScatterChart, {
      get series() {
        return [{ name: 's', points: state.points.filter(({ x }) => x < 9) }]
      },
    }),
  ])
  const edits: ((draft: typeof state) => void)[] = [
    (draft) => draft.line.series[0]!.values.splice(1, 1, 2),
    (draft) => draft.rows.push({ day: 'Wed', visits: 3 }),
    (draft) => (draft.rows[0]!.visits = 9),
    (draft) => (draft.goal.value = 5),
    (draft) => (draft.points[0]!.y = 7),
    (draft) => draft.points.push({ x: 5, y: 5 }),
  ]
  for (const edit of edits) {
    drawn.splice(0)
    act(() => setState((draft) => void edit(draft)))
    expect(drawn, String(edit)).not.toEqual([])
  }
  act(() => setState((draft) => void (draft.line.series[0]!.name = 'Site')))
  expect(texts('.tc-legend')[0]).toContain('Site')
})

test('data in a signal has to be replaced', () => {
  const [data, setData] = createSignal(line())
  show(() =>
    createComponent(
      LineChart,
      merge(() => data()),
    ),
  )
  drawn.splice(0)
  act(() =>
    setData((before) => {
      before.series[0]!.values[0] = 9
      return before
    }),
  )
  expect(drawn).toEqual([])
  act(() => setData({ ...line(), series: [{ name: 'Web', values: [9, 9, 9] }] }))
  expect(drawn).not.toEqual([])
})

test('data that contains itself is an error, not the end of the page', () => {
  const series: unknown[] = []
  series.push(series, series, series)
  const [store] = createStore({ series })
  show(() =>
    createComponent(LineChart, { x: [1], series: store.series as LineChartProps['series'] }),
  )
  expect(texts('[role=alert]')[0]).toMatch(/circular|cyclic/)
  expect(logged[0]).toHaveBeenCalledTimes(1)
  logged[0]!.mockClear()
})

test('a provider sees changes inside of its theme and words', () => {
  const [config, setConfig] = createStore({
    theme: {
      color1: '#111111',
      color2: { light: '#111111', dark: '#eeeeee' },
    },
    text: { showTable: 'Table' },
  })
  show(() =>
    createComponent(ChartProvider, {
      theme: config.theme as Theme,
      text: config.text,
      get children() {
        return createComponent(LineChart, line())
      },
    }),
  )
  act(() =>
    setConfig((draft) => {
      draft.theme.color1 = '#222222'
      draft.theme.color2.light = '#333333'
      draft.text.showTable = 'Tabelle'
    }),
  )
  const { style } = find('figure')
  expect(style.getPropertyValue('--tc-c1')).toBe('#222222')
  expect(style.getPropertyValue('--tc-c2')).toBe('light-dark(#333333, #eeeeee)')
  expect(find('.tc-tool').title).toBe('Tabelle')
})

test('actions are a part of the page they are written in, and are made once', () => {
  const Name = createContext('')
  const [title, setTitle] = createSignal('First')
  const [error, setError] = createSignal<string>()
  const made = vi.fn()
  const onClick = vi.fn()
  const Menu = () => {
    made()
    return createComponent(
      dynamic(() => 'button'),
      { onClick, children: useContext(Name) },
    )
  }
  show(() =>
    createComponent(Name, {
      value: 'Menu',
      get children() {
        return createComponent(LineChart, {
          ...line(),
          get title() {
            return title()
          },
          get error() {
            return error()
          },
          get actions() {
            return createComponent(Menu, {})
          },
        })
      },
    }),
  )
  const button = find('.tc-actions button')
  act(() => setTitle('Second'))
  act(() => setError('Offline'))
  act(() => setError(undefined))
  expect(find('.tc-actions button')).toBe(button)
  expect(button.textContent).toBe('Menu')
  button.click()
  expect([made, onClick].map(({ mock }) => mock.calls.length)).toEqual([1, 1])
})

test('while its data is on the way, Loading shows its fallback', async () => {
  let arrive: (data: LineChartProps) => void
  const [id, setId] = createSignal(1)
  show(() => {
    const data = createMemo(() => {
      id()
      return new Promise<LineChartProps>((resolve) => (arrive = resolve))
    })
    return createComponent(Loading, {
      fallback: 'Wait',
      get children() {
        return createComponent(
          LineChart,
          merge(() => data()),
        )
      },
    })
  })
  expect(container.textContent).toBe('Wait')
  isIdle()
  arrive!({ ...line(), title: 'Here' })
  await vi.waitFor(() => expect(texts('.tc-title')).toEqual(['Here']))
  expect(container.querySelector('canvas')).not.toBeNull()
  act(() => setId(2))
  expect(texts('.tc-title')).toEqual(['Here'])
  arrive!({ ...line(), title: 'New' })
  await vi.waitFor(() => expect(texts('.tc-title')).toEqual(['New']))
})

test('a listener can remove the chart', () => {
  const [isShown, setShown] = createSignal(true)
  const onSelect = vi.fn(() => void setShown(false))
  show(() => [createMemo(() => isShown() && createComponent(LineChart, { ...line(), onSelect }))])
  press('ArrowRight')
  act(() => press('Enter'))
  expect(onSelect.mock.calls).toEqual([[{ x: 'Mon', series: 'Web', value: 1 }]])
  expect(find('figure')).toBeNull()
  isIdle()
})

test('another type in place, and what is no type', () => {
  const [spec, setSpec] = createSignal({ type: 'gauge' } as unknown as ChartProps)
  show(() =>
    createComponent(
      Chart,
      merge(() => spec()),
    ),
  )
  expect(texts('[role=alert] span')[0]).toMatch(/^type is "gauge"\. Use one of line, area/)
  act(() => setSpec({ type: 'line', ...line() }))
  expect(find('canvas')).not.toBeNull()
  drawn.splice(0)
  act(() => setSpec({ type: 'pie', parts: [{ label: 'a', value: 1 }] }))
  expect([texts('[role=alert]'), texts('.tc-axis')]).toEqual([[], []])
  expect(drawn).not.toEqual([])
})

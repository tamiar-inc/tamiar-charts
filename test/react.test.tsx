// @vitest-environment happy-dom
import { act, Activity, type ReactNode, StrictMode, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Chart, ChartProvider, type ChartProps, LineChart } from '../src/react/index.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

const basic = {
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
}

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
  expect(container.innerHTML).toBe('')
  container.remove()
  const errors = [...logged.mock.calls]
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  expect(errors).toEqual([])
})

const render = (node: ReactNode) => act(async () => root.render(node))
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const click = (selector: string) =>
  act(async () => container.querySelector<HTMLElement>(selector)!.click())

function Counter() {
  const [count, setCount] = useState(0)
  return (
    <button type="button" className="counter" onClick={() => setCount(count + 1)}>
      {count}
    </button>
  )
}

test('works in StrictMode, with two charts that share nothing', async () => {
  await render(
    <StrictMode>
      <LineChart {...basic} title="a" actions={<Counter />} />
      <LineChart {...basic} title="b" />
    </StrictMode>,
  )
  expect(container.querySelectorAll('canvas')).toHaveLength(2)
  const ids = [...container.querySelectorAll('[id]')].map(({ id }) => id)
  expect([ids.length, new Set(ids).size]).toEqual([4, 4])
  await click('.counter')
  expect(texts('.counter')).toEqual(['1'])
})

test('actions keep their state with new props, and stay in place of an error', async () => {
  const chart = (props: object) => <LineChart {...basic} {...props} actions={<Counter />} />
  await render(chart({}))
  await click('.counter')
  await render(chart({ title: 'New', loading: true }))
  await click('.counter')
  expect(texts('.counter')).toEqual(['2'])
  await render(chart({ error: 'Offline' }))
  expect(texts('[role=alert]')).toEqual(['Offline'])
  await click('.counter')
  expect(texts('.counter')).toEqual(['1'])
  await render(<LineChart {...basic} />)
  expect(texts('.counter')).toEqual([])
  // Like any falsy action.
  await render(<LineChart {...basic} legend={false} actions={false} title="a" />)
  expect(container.querySelector('.tc-actions')).toBeNull()
})

test('data under actions in a spec is no element, and what React can show is', async () => {
  const show = (actions: unknown) =>
    render(<Chart {...({ ...basic, type: 'line', actions } as unknown as ChartProps)} />)
  for (const data of [
    { label: 'Export' },
    [{ label: 'Export' }],
    [['a', {}]],
    { $$typeof: 'react.element', then: true },
    new Date(0),
  ]) {
    await show(data)
    expect(container.querySelector('canvas')).not.toBeNull()
    expect(container.querySelector('.tc-actions')).toBeNull()
  }
  const elsewhere = document.createElement('div')
  for (const node of [
    <b key="a">Menu</b>,
    ['Me', [<b key="a">nu</b>]],
    new Set(['Me', 'nu']),
    'Menu',
    [<b key="a">Menu</b>, createPortal('…', elsewhere, 'b')],
  ]) {
    await show(node)
    expect(texts('.tc-actions')).toEqual(['Menu'])
  }
  await show(Promise.resolve('Menu'))
  expect(texts('.tc-actions')).toEqual(['Menu'])
})

test('events of actions reach the parents of the chart in React', async () => {
  const onClick = vi.fn()
  await render(
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div onClick={onClick}>
      <LineChart {...basic} actions={<Counter />} />
    </div>,
  )
  await click('.counter')
  expect(onClick).toHaveBeenCalledTimes(1)
})

test('the provider changes a chart midway, and the same words do not', async () => {
  const chart = <LineChart {...basic} />
  const show = (locale: string, showTable: string) =>
    render(
      <ChartProvider locale={locale} text={{ help: 'Hilfe' }}>
        <ChartProvider text={{ showTable }}>{chart}</ChartProvider>
      </ChartProvider>,
    )
  await show('en-US', 'Tabelle')
  expect(container.querySelector<HTMLElement>('.tc-tool')!.title).toBe('Tabelle')
  expect(texts('.tc-surface > span:last-child')).toEqual(['Hilfe'])
  drawn.splice(0)
  await show('en-US', 'Tabelle')
  expect(drawn).toEqual([])
  await show('de-DE', 'Daten')
  expect(container.querySelector<HTMLElement>('.tc-tool')!.title).toBe('Daten')
})

test('a selection goes to the last listener', async () => {
  const [first, last] = [vi.fn(), vi.fn()]
  const press = (key: string) =>
    act(async () => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      container.querySelector('.tc-surface')!.dispatchEvent(event)
    })
  await render(<LineChart {...basic} onSelect={first} />)
  await press('ArrowRight')
  await render(<LineChart {...basic} onSelect={last} />)
  await press('Enter')
  expect(first).not.toHaveBeenCalled()
  expect(last).toHaveBeenCalledWith({ x: 'Mon', series: 'Web', value: 1 })
})

test('a chart whose props changed while React had it hidden shows them', async () => {
  const show = (mode: 'visible' | 'hidden', title: string) =>
    render(
      <Activity mode={mode}>
        <LineChart {...basic} title={title} actions={<Counter />} />
      </Activity>,
    )
  await show('visible', 'a')
  await show('hidden', 'a')
  await show('hidden', 'b')
  await show('visible', 'b')
  expect(texts('.tc-title')).toEqual(['b'])
  expect(container.querySelector('canvas')).not.toBeNull()
  await click('.counter')
  expect(texts('.counter')).toEqual(['1'])
})

let arrive: (() => void) | null = null
/** Suspends until `arrive` is called. */
function Slow({ isWaiting }: { isWaiting: boolean }) {
  // oxlint-disable-next-line typescript/only-throw-error
  if (isWaiting) throw new Promise<void>((resolve) => (arrive = resolve))
  return null
}

const hiding: Record<string, (chart: ReactNode, isHidden: boolean) => ReactNode> = {
  Activity: (chart, isHidden) => (
    <Activity mode={isHidden ? 'hidden' : 'visible'}>{chart}</Activity>
  ),
  Suspense: (chart, isHidden) => (
    <Suspense fallback="…">
      {chart}
      <Slow isWaiting={isHidden} />
    </Suspense>
  ),
}

for (const [name, wrap] of Object.entries(hiding)) {
  for (const isStrict of [false, true]) {
    test(`a chart that ${name} hides keeps its state${isStrict ? ', in StrictMode' : ''}`, async () => {
      const actions = (
        <>
          <Counter />
          <input />
        </>
      )
      const show = async (isHidden: boolean) => {
        const content = wrap(<LineChart {...basic} title="a" actions={actions} />, isHidden)
        await render(isStrict ? <StrictMode>{content}</StrictMode> : content)
      }
      const hideAndShow = async () => {
        await show(true)
        expect(container.querySelector<HTMLElement>('.tc-host')!.style.display).toBe('none')
        drawn.splice(0)
        await act(async () => window.dispatchEvent(new Event('resize')))
        expect(drawn, 'hidden').toEqual([])
        await show(false)
        await act(async () => arrive?.())
        expect(container.querySelector<HTMLElement>('.tc-host')!.style.display).toBe('')
      }
      await show(false)
      await click('.counter')
      container.querySelector('input')!.value = 'typed'
      await click('.tc-legend button')
      const figure = container.querySelector('figure')
      await hideAndShow()
      expect(drawn, 'shown again').not.toEqual([])
      expect(container.querySelector('.tc-legend [aria-pressed=true]')!.textContent).toBe('Web')

      await click('.tc-tool')
      container.querySelector('.tc-table')!.scrollTop = 30
      await hideAndShow()
      expect(container.querySelector('.tc-table')!.scrollTop).toBe(30)
      expect(texts('.counter')).toEqual(['1'])
      expect(container.querySelector('input')!.value).toBe('typed')
      expect(container.querySelector('figure')).toBe(figure)
    })
  }
}

test('has the names of its components', () => {
  expect([Chart, LineChart].map(({ displayName }) => displayName)).toEqual(['Chart', 'LineChart'])
})

test('a spec without a known type, and another one after it', async () => {
  await render(<Chart {...({ type: 'gauge' } as unknown as ChartProps)} />)
  expect(texts('[role=alert] span')[0]).toMatch(/^type is "gauge"\. Use one of line, area/)
  await render(<Chart {...basic} type="line" />)
  expect(container.querySelector('canvas')).not.toBeNull()
})

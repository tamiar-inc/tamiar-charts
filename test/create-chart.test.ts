// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stories } from '../demo/stories.ts'
import { Chart, type ChartProps, createChart, LineChart, TableChart } from '../src/index.ts'
import { markup } from './markup.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

const basic = {
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
}

let container: HTMLElement
let drawn: Drawn[]
let logged: ReturnType<typeof vi.spyOn>
const size = { width: 500, height: 260 }
let resize: (() => void)[]
let arrive: (() => void)[]

beforeEach(() => {
  Object.assign(size, { width: 500, height: 260 })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => size.width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => size.height)
  const canvas = recordedContext()
  drawn = canvas.drawn
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas.context as never)
  logged = vi.spyOn(console, 'error')
  resize = []
  arrive = []
  vi.stubGlobal('ResizeObserver', fakeObserver(resize))
  vi.stubGlobal('IntersectionObserver', fakeObserver(arrive))
  container = document.body.appendChild(document.createElement('div'))
})

/** Tells what it observes with `isIntersecting`, when its entry in the list is called. */
const fakeObserver = (list: (() => void)[]) =>
  class {
    notify: () => void
    constructor(notify: (entries: object[]) => void) {
      this.notify = () => notify([{ isIntersecting: true }])
    }
    observe() {
      list.push(this.notify)
    }
    disconnect() {
      if (list.includes(this.notify)) list.splice(list.indexOf(this.notify), 1)
    }
  }

afterEach(() => {
  const errors = [...logged.mock.calls]
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  expect(errors).toEqual([])
})

const find = (selector: string) => container.querySelector<HTMLElement>(selector)!
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
/** What was painted since the last time. */
const painted = () => drawn.splice(0)
const press = (key: string) =>
  find('.tc-surface').dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
const move = (clientX: number) =>
  find('.tc-surface').dispatchEvent(
    new PointerEvent('pointermove', { clientX, clientY: 50, pointerType: 'mouse' }),
  )

/** How many listeners each target has, by the type of the event. */
function countListeners(targets: Record<string, EventTarget>) {
  const listeners = new Map<string, Set<unknown>>()
  const follow = (name: string, target: EventTarget) => {
    const { addEventListener, removeEventListener } = target
    const listenersOf = (type: string) => {
      const key = `${name} ${type}`
      return listeners.get(key) ?? listeners.set(key, new Set()).get(key)!
    }
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      listenersOf(type).add(listener)
      addEventListener.call(target, type, listener, options)
    })
    vi.spyOn(target, 'removeEventListener').mockImplementation((type, listener, options) => {
      listenersOf(type).delete(listener)
      removeEventListener.call(target, type, listener, options)
    })
  }
  for (const [name, target] of Object.entries(targets)) follow(name, target)
  const matchMedia = window.matchMedia.bind(window)
  let queries = 0
  vi.stubGlobal('matchMedia', (query: string) => {
    const list = matchMedia(query)
    follow(`query ${queries++}`, list)
    return list
  })
  return () => [...listeners].flatMap(([key, { size }]) => (size > 0 ? [key] : []))
}

test('is mounted, updated, emptied and mounted again', () => {
  const chart = createChart(LineChart, { ...basic, title: 'Before' })
  chart.update({ ...basic, title: 'First' })
  expect(container.innerHTML).toBe('')
  chart.mount(container)
  expect(() => chart.mount(container)).toThrow('already mounted')
  expect(texts('.tc-title')).toEqual(['First'])
  expect(painted()).not.toEqual([])

  chart.update({ ...structuredClone(basic), title: 'First' })
  expect(painted(), 'the same data').toEqual([])
  chart.update({ ...basic, title: 'Second' })
  expect(texts('.tc-title')).toEqual(['Second'])
  painted()
  chart.update({ series: basic.series, x: ['Mon', 'Tue', 'Sun'] })
  expect(texts('.tc-title'), 'props are replaced, not merged').toEqual([])
  expect(painted()).not.toEqual([])

  chart.destroy()
  chart.destroy()
  expect(container.innerHTML).toBe('')
  chart.update({ ...basic, title: 'Third' })
  expect(container.innerHTML).toBe('')
  const other = document.body.appendChild(document.createElement('div'))
  chart.mount(other)
  expect(other.querySelector('.tc-title')!.textContent).toBe('Third')
  expect(painted()).not.toEqual([])
  chart.destroy()
})

test('a pause stops listening and keeps everything in place', () => {
  const listening = countListeners({ window, document })
  for (const { chart: spec } of [stories.line[0]!, stories.number[0]!, stories.tree[0]!]) {
    const chart = createChart(Chart, spec)
    chart.mount(container)
    move(200)
    const before = container.innerHTML
    chart.pause()
    chart.pause()
    expect([listening(), resize, arrive]).toEqual([[], [], []])
    painted()
    chart.update({ ...spec, title: 'Later' })
    expect([container.innerHTML, painted()]).toEqual([before, []])

    const surface = find('.tc-surface')
    chart.mount(container)
    expect(() => chart.mount(container)).toThrow('already mounted')
    expect(find('.tc-surface')).toBe(surface)
    expect(texts('.tc-title')).toEqual(['Later'])
    expect(painted()).not.toEqual([])
    expect(resize).toHaveLength(1)
    chart.pause()
    chart.destroy()
    expect(container.innerHTML).toBe('')
    expect([listening(), resize, arrive]).toEqual([[], [], []])
  }
})

test('can go while it is being drawn', () => {
  const listening = countListeners({ window, document })
  // As in Chrome, what goes with the focus tells so first.
  const { remove } = Element.prototype
  vi.spyOn(Element.prototype, 'remove').mockImplementation(function (this: Element) {
    const focused = document.activeElement
    if (this.contains(focused))
      focused!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    remove.call(this)
  })
  const changes: Partial<ChartProps>[] = [{ type: 'bar' }, { error: 'Offline' }]
  for (const change of changes) {
    for (const how of ['destroy', 'pause'] as const) {
      const chart = createChart(Chart, { ...basic, type: 'line' })
      chart.mount(container)
      find('.tc-surface').focus()
      const leave = vi.fn(() => chart[how]())
      container.addEventListener('focusout', leave, { once: true })
      chart.update({ ...basic, type: 'line', ...change } as ChartProps)
      expect(leave).toHaveBeenCalledTimes(1)
      expect(container.querySelectorAll('figure')).toHaveLength(how === 'destroy' ? 0 : 1)
      expect([listening(), resize, arrive]).toEqual([[], [], []])
      chart.mount(container)
      expect(container.querySelectorAll('figure')).toHaveLength(1)
      chart.destroy()
      expect(container.innerHTML).toBe('')
    }
  }
  const chart = createChart(LineChart, basic, {
    onActionsTarget: (target) => target && chart.destroy(),
  })
  chart.mount(container)
  expect([container.innerHTML, listening()]).toEqual(['', []])
})

test('another type gets nodes of its own, and is drawn', () => {
  const chart = createChart(Chart, { ...basic, type: 'line' })
  chart.mount(container)
  for (const type of ['bar', 'area', 'line'] as const) {
    painted()
    const old = find('canvas')
    chart.update({ ...basic, type })
    expect(find('canvas')).not.toBe(old)
    expect(find('.tc').getAttribute('aria-label')?.toLowerCase()).toBe(`${type} chart`)
    expect(painted(), type).not.toEqual([])
  }
  chart.destroy()
})

test('is drawn also when its size changes twice, and at the last size', () => {
  const props = { x: ['a', 'b'], series: [{ name: 's', values: [97, 99] }] }
  const chart = createChart(LineChart, props)
  // The note that the axis does not start at 0 takes space.
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
    () => size.height - 20 * container.querySelectorAll('.tc-note').length,
  )
  chart.mount(container)
  expect(texts('.tc-note')).toHaveLength(1)
  expect(painted()).not.toEqual([])
  resize.forEach((notify) => notify())
  expect(find('canvas').style.height).toBe('240px')
  chart.destroy()
})

test('what stands at the top right stays through an error, and hears where it is', () => {
  const actions = document.createElement('button')
  const clicked = vi.fn()
  actions.addEventListener('click', clicked)
  const chart = createChart(LineChart, basic, { actions })
  chart.mount(container)
  const click = () => find('.tc-tools button:not(.tc-tool)').click()
  click()
  chart.update({ ...basic, error: 'Offline' })
  expect(texts('[role=alert]')).toEqual(['Offline'])
  click()
  chart.update(basic)
  click()
  expect(clicked).toHaveBeenCalledTimes(3)

  const other = document.createElement('a')
  chart.update(basic, { actions: other })
  expect(find('.tc-tools a')).toBe(other)
  expect(actions.isConnected).toBe(false)

  const heard: (HTMLElement | null)[] = []
  const show = (error: string | null) => chart.update({ ...basic, error }, { onActionsTarget })
  let error: string | null = null
  function onActionsTarget(target: HTMLElement | null) {
    heard.push(target)
    // One who is told may update the chart at once.
    if (target) show(error)
  }
  show(error)
  show((error = 'Offline'))
  show(error)
  expect(heard).toHaveLength(3)
  expect(heard[1]).toBeNull()
  expect(heard[2]).toBe(find('.tc-actions'))
  chart.update(basic, {})
  expect(heard[3]).toBeNull()
  expect(find('.tc-actions')).toBeNull()
  chart.destroy()
  expect(heard).toHaveLength(4)
})

test('takes over the page of a server', () => {
  const props = { ...basic, title: 'Visits <1>' }
  container.innerHTML = createChart(LineChart, props, { idPrefix: 'a' }).prerender()
  expect(find('noscript')).not.toBeNull()
  const [figure, title] = [find('figure'), find('.tc-title')]
  const chart = createChart(LineChart, props, { idPrefix: 'b' })
  chart.mount(container)
  expect([find('figure'), find('.tc-title')]).toEqual([figure, title])
  expect([title.id, figure.getAttribute('aria-labelledby')]).toEqual(['b-title', 'b-title'])
  expect(find('noscript')).toBeNull()
  expect(painted()).not.toEqual([])
  find('.tc-tool').click()
  expect(texts('tbody th')).toEqual(basic.x)
  chart.destroy()
})

test('charts on one page do not share IDs, places or series', () => {
  const [first, second] = ['a', 'b'].map((title) => {
    const chart = createChart(LineChart, { ...basic, title })
    const place = container.appendChild(document.createElement('div'))
    chart.mount(place)
    return { chart, place }
  })
  const ids = [...container.querySelectorAll('[id]')].map(({ id }) => id)
  expect(ids).toHaveLength(4)
  expect(new Set(ids).size).toBe(4)
  move(200)
  expect(first!.place.querySelector('.tc-tooltip')).not.toBeNull()
  expect(second!.place.querySelector('.tc-tooltip')).toBeNull()
  first!.chart.destroy()
  expect(second!.place.querySelector('canvas')).not.toBeNull()
  second!.chart.destroy()
})

test('focus and place survive new data', () => {
  const chart = createChart(LineChart, { ...basic, title: 'a' })
  chart.mount(container)
  const plot = find('.tc-surface')
  plot.focus()
  press('End')
  chart.update({ ...basic, title: 'b', loading: true, description: 'more' })
  expect(document.activeElement).toBe(plot)
  expect(texts('[role=status]')).toEqual(['Wed. Web 3. App 6'])
  chart.destroy()
})

test('a plot that goes takes its tooltip along', () => {
  const listening = countListeners({ window, document })
  const chart = createChart(LineChart, basic)
  chart.mount(container)
  move(200)
  expect(find('.tc-tooltip')).not.toBeNull()
  expect(listening()).toEqual(expect.arrayContaining(['document pointerdown', 'window scroll']))
  chart.update({ ...basic, error: 'Offline' })
  // Only what tells of colors and zoom is there for all of its life.
  expect(listening()).toEqual(['query 0 change', 'window resize', 'document transitionend'])
  chart.update(basic)
  expect(find('.tc-surface')).not.toBeNull()
  expect(find('.tc-tooltip')).toBeNull()

  // A tree moves to another place in the page when it has to scroll.
  const { chart: tree } = stories.tree[0]!
  const other = createChart(Chart, tree)
  chart.destroy()
  Object.assign(size, { width: 2000, height: 2000 })
  other.mount(container)
  find('.tc-surface').focus()
  press('ArrowRight')
  expect(find('.tc-tooltip')).not.toBeNull()
  Object.assign(size, { width: 200, height: 100 })
  resize.forEach((notify) => notify())
  expect(find('.tc-scroll .tc-surface')).not.toBeNull()
  expect([find('.tc-tooltip'), find('[role=alert]')]).toEqual([null, null])
  other.destroy()
})

test('keeps its picture while it is hidden, and draws again when it is seen', () => {
  const chart = createChart(LineChart, basic)
  const rects = vi.spyOn(Element.prototype, 'getClientRects')
  const hide = () => {
    rects.mockReturnValue([] as unknown as DOMRectList)
    Object.assign(size, { width: 0, height: 0 })
  }
  const show = () => {
    rects.mockReturnValue([new DOMRect()] as unknown as DOMRectList)
    Object.assign(size, { width: 500, height: 260 })
    resize.forEach((notify) => notify())
  }
  hide()
  chart.mount(container)
  expect(find('canvas')).toBeNull()
  show()
  expect(painted()).not.toEqual([])
  hide()
  resize.forEach((notify) => notify())
  chart.update({ ...basic, title: 'New' })
  expect(find('canvas')).not.toBeNull()
  chart.update({ ...basic, x: ['Mon', 'Tue', 'Sun'] })
  expect(texts('.tc-axis text')).toContain('Sun')
  expect(painted(), 'not seen').toEqual([])
  // Its colors may be others now, and no transition told so.
  show()
  expect(painted()).not.toEqual([])
  chart.destroy()
})

test('is updated while it is not on the page', () => {
  const chart = createChart(LineChart, basic)
  chart.mount(container)
  move(200)
  painted()
  const rects = vi.spyOn(Element.prototype, 'getClientRects')
  rects.mockImplementation(function (this: Element) {
    return (this.isConnected ? [new DOMRect()] : []) as unknown as DOMRectList
  })
  container.remove()
  chart.update({ ...basic, x: ['Mon', 'Tue', 'Sun'] })
  expect(painted()).toEqual([])
  // Back at the same size, of which no observer tells.
  document.body.append(container)
  arrive.splice(0).forEach((notify) => notify())
  expect(painted()).not.toEqual([])
  expect(texts('.tc-axis text')).toContain('Sun')
  chart.destroy()
})

test('an error while rendering, painting or placing is shown until new props come', () => {
  logged.mockImplementation(() => {})
  const chart = createChart(LineChart, basic)
  const fail = function () {
    throw new Error('Broken')
  }
  chart.mount(container)
  const breaks: (() => { mockRestore: () => void })[] = [
    () => vi.spyOn(Intl, 'NumberFormat').mockImplementation(fail as never),
    () => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(fail),
    () => vi.spyOn(window, 'getComputedStyle').mockImplementation(fail),
  ]
  breaks.forEach((start, index) => {
    const mock = start()
    chart.update({ ...basic, title: `t${index}`, format: 'percent', x: ['a', 'b', `c${index}`] })
    expect(texts('[role=alert]')).toEqual(['Broken'])
    expect(texts('.tc-title')).toEqual([`t${index}`])
    expect(find('canvas')).toBeNull()
    mock.mockRestore()
    chart.update(basic)
    expect(find('[role=alert]')).toBeNull()
    expect(find('canvas')).not.toBeNull()
  })
  expect(logged).toHaveBeenCalledTimes(3)
  logged.mockClear()
  chart.destroy()
})

test('nothing listens or observes after many charts are gone', () => {
  const listening = countListeners({ window, document })
  for (let round = 0; round < 3; round++) {
    for (const { chart: spec } of Object.values(stories).flat()) {
      const chart = createChart(Chart, spec)
      chart.mount(container)
      if (find('.tc-surface')) {
        move(200)
        press('ArrowRight')
        expect(listening().join()).toMatch(/window resize.*query \d+ change/)
        expect(resize).toHaveLength(1)
      }
      if (round === 1) chart.update({ ...spec, error: 'Offline' })
      if (round === 2) find('.tc-tool')?.click()
      chart.destroy()
      expect([listening(), resize, arrive]).toEqual([[], [], []])
    }
  }
})

test('words that say the same are no change, and other words are', () => {
  const chart = createChart(LineChart, basic, { text: { help: 'a' }, locale: 'de-DE' })
  chart.mount(container)
  painted()
  chart.update(basic, { text: { help: 'a' }, locale: 'de-DE' })
  expect(painted()).toEqual([])
  chart.update(basic, { text: { help: 'b', showTable: 'Tabelle' } })
  expect(texts('.tc-surface > span:last-child')).toEqual(['b'])
  expect(find('.tc-tool').title).toBe('Tabelle')
  chart.destroy()
})

test('a table is not built again for nothing', () => {
  const rows = Array.from({ length: 50 }, (_, index) => [`row ${index}`])
  const props = { columns: [{ label: 'a' }], rows }
  const chart = createChart(TableChart, props)
  chart.mount(container)
  const compared = vi.spyOn(Element.prototype, 'nodeName', 'get')
  chart.update({ ...props, footnote: 'f' })
  const few = compared.mock.calls.length
  chart.update({ ...props, footnote: 'f', className: 'c' })
  expect(compared.mock.calls.length - few).toBeLessThan(20)
  chart.destroy()
})

test('every story is drawn in place of every other', () => {
  const chart = createChart(Chart, {} as ChartProps)
  chart.mount(container)
  const specs = Object.values(stories).flatMap((list) => list.slice(0, 3))
  for (const { chart: spec, name } of [...specs, ...specs.toReversed()]) {
    chart.update(spec)
    const { type } = spec
    const fresh = document.body.appendChild(document.createElement('div'))
    const alone = createChart(Chart, spec, { idPrefix: 'alone' })
    alone.mount(fresh)
    const clean = (node: HTMLElement) =>
      markup(node).replaceAll(/(tc-\d+|alone)-(title|help)/g, '$2')
    expect(clean(container), `${type}: ${name}`).toBe(clean(fresh))
    alone.destroy()
    fresh.remove()
  }
  chart.destroy()
})

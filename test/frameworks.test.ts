// @vitest-environment happy-dom
import { execFileSync } from 'node:child_process'
import { afterEach, beforeEach, describe, expect, test, vi } from 'bun:test'
import { nameOf } from '../src/openui/arrange.ts'
import { type ChartType, specSchemas } from '../src/schema/specs.ts'
import { frameworks } from './frameworks/index.ts'
import { line, type Page, type Scene, served, strayKeys } from './frameworks/scene.ts'
import { countListeners, fakeObserver } from './listening.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

/* What the wrapper of every framework has to do. */

let container: HTMLElement
let page: Page | null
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
  page = null
})

afterEach(async () => {
  await page?.unmount()
  const left = [container.querySelectorAll('*').length, container.textContent]
  const messages = logged.flatMap(({ mock }) => mock.calls)
  const stillListening = listening()
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  expect(left).toEqual([0, ''])
  expect([stillListening, observing]).toEqual([[], []])
  expect(messages).toEqual([])
})

const find = (selector: string) => container.querySelector<HTMLElement>(selector)!
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const click = (selector: string) => page!.act(() => find(selector).click())
const press = (key: string) =>
  page!.act(() =>
    find('.tc-surface').dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    ),
  )
const print = (type: 'beforeprint' | 'afterprint') => window.dispatchEvent(new Event(type))
const one = (props: object = {}): Scene => ({
  providers: [],
  charts: [{ props: { ...line(), ...props } }],
})

/** Of a server, without and with stray keys in the specs. */
const htmlOf = (name: string): [string, string] =>
  JSON.parse(
    execFileSync('bun', ['test/frameworks/print-html.ts', name], {
      encoding: 'utf8',
      timeout: 20_000,
    }),
  )

describe.each(Object.entries(frameworks))('%s', (name, framework) => {
  const open = async (scene: Scene) => (page = await framework.open(container, scene))

  test('1. draws, and leaves nothing behind', async () => {
    await open(one())
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(drawn).not.toEqual([])
    expect(listening().join()).toMatch(/window resize.*window beforeprint/)
    expect(observing).toHaveLength(1)
    // Afterwards, see afterEach.
  })

  test('1. leaves nothing behind while it is printed, or in the middle of a change', async () => {
    const { change } = await open(one())
    await press('ArrowRight')
    print('beforeprint')
    await change((scene) => {
      scene.charts[0]!.props.series[0]!.values = [7, 8, 9]
      scene.charts = []
    })
    expect(container.querySelector('canvas')).toBeNull()
    expect([listening(), observing]).toEqual([[], []])
    drawn.splice(0)
    print('afterprint')
    expect(drawn).toEqual([])
  })

  test('2. does not paint again without a change', async () => {
    const { change } = await open(one({ onSelect: () => {} }))
    drawn.splice(0)
    await change((scene) => {
      scene.charts[0]!.props = { ...line(), onSelect: () => {} }
    })
    await change((scene) => {
      scene.providers = scene.providers.map((config) => ({ ...config }))
    })
    await press('ArrowRight')
    expect(texts('.tc-tooltip-title')).toEqual(['Mon'])
    expect(drawn).toEqual([])
  })

  test('3. paints new data, wherever it changed', async () => {
    const { change } = await open(one())
    const changes: ((scene: Scene) => void)[] = [
      (scene) => (scene.charts[0]!.props = { ...line(), x: ['Mon', 'Tue', 'Sun'] }),
      (scene) => (scene.charts[0]!.props.series[1]!.values[0] = 50),
      ({ charts: [chart] }) => {
        chart!.props.x.push('Mon')
        for (const { values } of chart!.props.series) values.push(9)
      },
      (scene) => scene.charts[0]!.props.series.pop(),
      (scene) => (scene.charts[0]!.props.series = line().series),
    ]
    for (const edit of changes) {
      drawn.splice(0)
      await change(edit)
      expect(drawn, String(edit)).not.toEqual([])
    }
    await change((scene) => (scene.charts[0]!.props.title = 'New'))
    expect(texts('.tc-title')).toEqual(['New'])
    await change((scene) => delete scene.charts[0]!.props.title)
    expect(texts('.tc-title')).toEqual([])
  })

  test('4. charts share no ID', async () => {
    await open({ providers: [], charts: [...one({ title: 'a' }).charts, ...served().charts] })
    const ids = [...container.querySelectorAll('[id]')].map(({ id }) => id)
    expect([ids.length, new Set(ids).size]).toEqual([6, 6])
    for (const figure of container.querySelectorAll('figure')) {
      const title = document.getElementById(figure.getAttribute('aria-labelledby')!)
      expect(figure.contains(title)).toBe(true)
    }
  })

  test('4. a height that is not valid gives way to the default', async () => {
    const { change } = await open(one({ height: 400 }))
    const height = () => find('figure').style.minHeight
    expect(height()).toBe('400px')
    for (const wrong of [10_000_000, 4001, 79, -400, Number.NaN, 'tall']) {
      await change((scene) => Object.assign(scene.charts[0]!.props, { height: wrong }))
      expect(height(), String(wrong)).toBe('320px')
      await change((scene) => (scene.charts[0]!.props.error = 'Offline'))
      expect(height(), `${wrong} with an error`).toBe('320px')
      await change((scene) => delete scene.charts[0]!.props.error)
    }
  })

  test('5. actions work, also in place of an error, and can come and go', async () => {
    const { change } = await open({ providers: [], charts: [{ props: line(), hasCounter: true }] })
    await click('.counter')
    await change((scene) => (scene.charts[0]!.props.title = 'New'))
    await click('.counter')
    expect(texts('.tc-actions .counter')).toEqual(['2'])
    await change((scene) => (scene.charts[0]!.props.error = 'Offline'))
    expect(texts('[role=alert]')).toEqual(['Offline'])
    const before = Number(texts('.tc-actions .counter')[0])
    await click('.counter')
    expect(texts('.tc-actions .counter')).toEqual([String(before + 1)])
    await change((scene) => delete scene.charts[0]!.props.error)
    expect(texts('.tc-actions .counter')).toHaveLength(1)
    await change((scene) => (scene.charts[0]!.hasCounter = false))
    expect([texts('.counter'), texts('.tc-actions')]).toEqual([[], []])
    await change((scene) => (scene.charts[0]!.hasCounter = true))
    await click('.counter')
    expect(texts('.tc-actions .counter')).toEqual(['1'])
  })

  test('5. actions stay in place, with the focus, while other things change', async () => {
    const { change } = await open({
      providers: [{ mode: 'light', text: { showTable: 'Table' } }],
      charts: [{ props: line(), hasCounter: true }],
    })
    const counter = find('.counter')
    counter.focus()
    const changes: ((scene: Scene) => void)[] = [
      ({ providers: [config] }) => (config!.mode = 'dark'),
      ({ providers: [config] }) => (config!.theme = { color1: '#111111' }),
      ({ providers: [config] }) => (config!.locale = 'de-DE'),
      ({ providers: [config] }) => (config!.text = { showTable: 'Tabelle' }),
      ({ charts: [chart] }) => (chart!.props.title = 'New'),
      ({ charts: [chart] }) => (chart!.props.onSelect = () => {}),
    ]
    for (const edit of changes) {
      await change(edit)
      // An element that is taken out loses it, also when it is put back.
      expect(document.activeElement === counter, String(edit)).toBe(true)
    }
    expect([find('figure').style.colorScheme, find('.tc-tool').title]).toEqual(['dark', 'Tabelle'])
  })

  test('6. a selection goes to the last listener, and only with one it can be made', async () => {
    const [first, last] = [vi.fn(), vi.fn()]
    const { change } = await open(one({ onSelect: first }))
    await press('ArrowRight')
    await change((scene) => (scene.charts[0]!.props.onSelect = last))
    await press('Enter')
    expect(first).not.toHaveBeenCalled()
    expect(last.mock.calls).toEqual([[{ x: 'Mon', series: 'Web', value: 1 }]])
    await change((scene) => delete scene.charts[0]!.props.onSelect)
    await press('Enter')
    expect(last).toHaveBeenCalledTimes(1)
  })

  test('7. providers in each other give language, words, colors and mode, also later', async () => {
    const { change } = await open({
      providers: [
        { locale: 'de-DE', text: { help: 'Hilfe', showTable: 'Tabelle' }, mode: 'light' },
        { text: { showTable: 'Daten' }, theme: { color1: '#111111', color2: '#222222' } },
      ],
      charts: [{ props: { ...line(), theme: { color2: '#333333' } } }],
    })
    const style = (property: string) => find('figure').style.getPropertyValue(property)
    const colors = () => ['--tc-c1', '--tc-c2', 'color-scheme'].map(style)
    const words = () => [find('.tc-tool').title, ...texts('.tc-surface > span:last-child')]
    const number = async () => {
      await press('Escape')
      await press('ArrowRight')
      return texts('.tc-tooltip .tc-value')[0]
    }
    expect(colors()).toEqual(['#111111', '#333333', 'light'])
    expect(words()).toEqual(['Daten', 'Hilfe'])

    drawn.splice(0)
    await change((scene) => (scene.providers[1] = { ...scene.providers[1] }))
    expect(drawn, 'the same').toEqual([])

    await change(({ providers }) => {
      providers[0]!.mode = 'dark'
      providers[1]!.theme = { color1: '#444444' }
      delete providers[1]!.text
    })
    expect(colors()).toEqual(['#444444', '#333333', 'dark'])
    expect(words()).toEqual(['Tabelle', 'Hilfe'])

    await change((scene) => (scene.charts[0]!.props.series[0]!.values[0] = 1234.5))
    expect(await number()).toBe('1.234,5')
    await change((scene) => (scene.providers[0]!.locale = 'en-US'))
    expect(await number()).toBe('1,234.5')
    await change((scene) => (scene.charts[0]!.props.locale = 'de-DE'))
    expect(await number()).toBe('1.234,5')
  })

  test('8. takes over the page of a server, which has the same charts', async () => {
    const [html] = htmlOf(name)
    container.innerHTML = html
    expect(container.querySelectorAll('noscript')).toHaveLength(2)
    const [figures, titles] = ['figure', '.tc-title'].map((selector) => [
      ...container.querySelectorAll(selector),
    ])
    const styles = figures!.map((figure) => figure.getAttribute('style'))
    expect(styles[0]).toMatch(/color-scheme:dark;.*--tc-c1:light-dark\(#123456, #abcdef\)/)

    page = await framework.open(container, served(), true)
    expect(container.querySelectorAll('canvas')).toHaveLength(2)
    expect(container.querySelector('noscript')).toBeNull()
    expect([...container.querySelectorAll('figure')]).toEqual(figures)
    titles!.forEach((title, index) => {
      expect(title.isConnected).toBe(true)
      expect(html).toContain(`id="${title.id}"`)
      expect(figures![index]!.getAttribute('aria-labelledby')).toBe(title.id)
    })
    await click('.counter')
    expect(texts('.counter')).toEqual(['1'])
    await page.change((scene) => (scene.charts[1]!.props.title = 'Changed'))
    expect(texts('.tc-title')).toEqual(['First', 'Changed'])
  })

  test('9. what is no prop of a chart changes nothing, as a model may write anything', async () => {
    const [html, strayed] = htmlOf(name)
    expect(strayed).toBe(html)

    // Not on a server, where Vue gives `v-show` to a component as such a style.
    const inBrowser = { ...strayKeys, ...framework.strayKeys, style: 'color:red;display:none' }
    const { change } = await open(one({ title: 'a' }))
    const before = container.innerHTML
    await change((scene) => Object.assign(scene.charts[0]!.props, inBrowser))
    expect(container.innerHTML).toBe(before)
    await page!.unmount()
    await open(one({ title: 'a', ...inBrowser }))
    const withoutIds = (markup: string) =>
      markup.replaceAll(/(id|labelledby|describedby)="[^"]*"/g, '')
    expect(withoutIds(container.innerHTML)).toBe(withoutIds(before))
    expect(container.querySelector('canvas')).not.toBeNull()
  })
})

test('every framework has a component for every type', async () => {
  const names = ['Chart', ...Object.keys(specSchemas).map((type) => nameOf(type as ChartType))]
  const entries = {
    core: await import('../src/index.ts'),
    react: await import('../src/react/index.ts'),
    vue: await import('../src/vue/index.ts'),
    svelte: await import('../src/svelte/index.ts'),
    solid: await import('../src/solid/index.ts'),
  }
  for (const [framework, entry] of Object.entries(entries)) {
    const charts = Object.keys(entry).filter((name) => /^[A-Z].*Chart$|^Chart$/.test(name))
    expect(charts.toSorted(), framework).toEqual(names.toSorted())
  }
})

// @vitest-environment happy-dom
import {
  type App,
  type Component,
  computed,
  createApp,
  createSSRApp,
  defineAsyncComponent,
  nextTick,
  reactive,
  ref,
  shallowReactive,
  shallowRef,
} from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Theme } from '../src/index.ts'
import { specSchemas } from '../src/schema/index.ts'
import * as charts from '../src/vue/index.ts'
import { chartProps } from '../src/vue/props.ts'
import { countListeners, fakeObserver } from './listening.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

const line = () => ({
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
})

let container: HTMLElement
let app: App | null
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
  app = null
})

afterEach(() => {
  app?.unmount()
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

const Counter: Component = {
  data: () => ({ count: 0 }),
  template: '<button class="counter" @click="count++">{{ count }}</button>',
}

/** Shows a template, which can use all charts and what `state` has. */
async function show(
  template: string,
  state: object = {},
  components: Record<string, Component> = {},
) {
  app = createApp({ template, setup: () => state })
  for (const [name, component] of Object.entries({ ...charts, Counter, ...components })) {
    app.component(name, component as Component)
  }
  app.mount(container)
  await settled()
}

const settled = async () => {
  await nextTick()
  await nextTick()
}
const find = (selector: string) => container.querySelector<HTMLElement>(selector)!
const texts = (selector: string) =>
  [...container.querySelectorAll(selector)].map((node) => node.textContent)
const press = (key: string) =>
  find('.tc-surface').dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
const isIdle = () => expect([listening(), observing]).toEqual([[], []])

test('knows every prop of a spec, and which are booleans', () => {
  const props = Object.values(specSchemas).flatMap(({ shape }) => Object.entries(shape))
  const isBoolean = (schema: { safeParse: (value: unknown) => { success: boolean } }) =>
    schema.safeParse(true).success
  for (const [name, schema] of props) {
    expect(name in chartProps, name).toBe(true)
    expect(chartProps[name as keyof typeof chartProps] !== null, name).toBe(isBoolean(schema))
  }
  const ofHosts = ['loading', 'error', 'locale', 'className', 'theme', 'mode', 'onSelect']
  expect(Object.keys(chartProps).toSorted()).toEqual(
    [...new Set([...props.map(([name]) => name), ...ofHosts])].toSorted(),
  )
})

test('takes props as templates write them', async () => {
  const bars = { x: ['a', 'b'], series: line().series.map((one) => ({ ...one, values: [1, 2] })) }
  await show(
    `<BarChart v-bind="bars" stacked x-label="Day" />
    <BarChart v-bind="bars" />
    <BarChart v-bind="bars" :legend="false" />
    <Chart type="bar" v-bind="bars" loading />`,
    { bars },
  )
  const figures = [...container.querySelectorAll('figure')]
  const has = (selector: string) => figures.map((figure) => !!figure.querySelector(selector))
  // Not given is not false.
  expect(has('.tc-legend')).toEqual([true, true, false, true])
  expect(figures.map((figure) => figure.getAttribute('aria-busy'))).toEqual([
    'false',
    'false',
    'false',
    'true',
  ])
  expect(figures[0]!.textContent).toContain('Day')
  press('ArrowRight')
  expect(texts('.tc-tooltip')[0]).toContain('Total')
})

test('a class is on the chart, also for scoped styles, and it can be listened to', async () => {
  const Page = {
    template: '<LineChart v-bind="data" :class="[\'wide\', { on }]" @click="open" />',
    __scopeId: 'data-v-page',
    props: ['on'],
    setup: () => ({ data: { ...line(), className: 'own' }, open }),
  }
  const Site = {
    template: '<Page :on="on" class="outer" />',
    __scopeId: 'data-v-site',
    setup: () => ({ on }),
  }
  const open = vi.fn()
  const on = ref(false)
  await show('<main><Site /></main>', {}, { Page, Site })
  const figure = find('figure')
  const host = container.querySelector('main')!.firstElementChild!
  expect(figure.className).toBe('tc own wide outer')
  for (const node of [figure, host]) {
    const scopes = node.getAttributeNames().filter((name) => name.startsWith('data-v-'))
    expect(scopes.toSorted()).toEqual(['data-v-page', 'data-v-site'])
  }
  expect(host.className).toBe('tc-host')
  on.value = true
  await settled()
  expect(figure.className).toBe('tc own wide on outer')
  figure.click()
  expect(open).toHaveBeenCalledTimes(1)
})

test('a listener for one selection gets one', async () => {
  const select = vi.fn()
  await show('<LineChart v-bind="data" @select.once="select" />', { data: line(), select })
  press('ArrowRight')
  press('Enter')
  press('Enter')
  expect(select.mock.calls).toEqual([[{ x: 'Mon', series: 'Web', value: 1 }]])
})

test('v-show hides it, also on a server', async () => {
  const chart = (isShown: boolean) =>
    renderToString(
      createSSRApp({
        components: { LineChart: charts.LineChart },
        template: '<LineChart v-show="isShown" v-bind="data" />',
        setup: () => ({ data: line(), isShown }),
      }),
    )
  expect(await chart(false)).toMatch(
    /^<div style="display:none;" class="tc-host">|^<div class="tc-host" style="display:none;">/,
  )
  expect(await chart(true)).toMatch(/^<div class="tc-host"><div/)

  const isShown = ref(true)
  await show('<LineChart v-show="isShown" v-bind="data" />', { data: line(), isShown })
  isShown.value = false
  await settled()
  expect((container.firstElementChild as HTMLElement).style.display).toBe('none')
  isShown.value = true
  await settled()
  expect((container.firstElementChild as HTMLElement).style.display).toBe('')
})

test('sees what changes inside of reactive data, wherever it is', async () => {
  const deep = reactive(line())
  const rows = ref([
    { day: 'Mon', visits: 1 },
    { day: 'Tue', visits: 2 },
  ])
  const visits = ref([1, 2])
  const points = ref([
    { x: 1, y: 2 },
    { x: 3, y: 4 },
  ])
  const goal = reactive({ label: 'Goal', value: 3 })
  await show(
    `<LineChart :x="deep.x" :series="deep.series" />
    <LineChart :x="rows.map(({ day }) => day)" :series="[{ name: 's', values: rows.map(({ visits }) => visits) }]" />
    <LineChart :x="['a', 'b']" :series="[{ name: 's', values: visits }]" :references="[goal]" />
    <ScatterChart :series="[{ name: 's', points: some }]" />`,
    // A plain array of reactive points.
    { deep, rows, visits, goal, some: computed(() => points.value.filter(({ x }) => x < 9)) },
  )
  const edits = [
    () => deep.series[0]!.values.splice(1, 1, 2),
    () => (deep.series[0]!.name = 'Site'),
    () => rows.value.push({ day: 'Wed', visits: 3 }),
    () => (rows.value[0]!.visits = 9),
    () => (visits.value[1] = 8),
    () => (goal.value = 5),
    () => (points.value[0]!.y = 7),
    () => points.value.push({ x: 5, y: 5 }),
  ]
  for (const edit of edits) {
    drawn.splice(0)
    edit()
    await settled()
    // The name of a series is no part of the picture.
    if (edit === edits[1]) expect(texts('.tc-legend')[0]).toContain('Site')
    else expect(drawn, String(edit)).not.toEqual([])
  }
})

test('data that is not reactive has to be replaced', async () => {
  const data = shallowRef(line())
  const inner = shallowReactive({ data: line() })
  await show('<LineChart v-bind="data" /><LineChart v-bind="inner.data" />', { data, inner })
  drawn.splice(0)
  data.value.series[0]!.values[0] = 9
  inner.data.series[0]!.values[0] = 9
  await settled()
  expect(drawn).toEqual([])
  data.value = { ...data.value, series: [{ name: 'Web', values: [9, 9, 9] }] }
  await settled()
  expect(drawn).not.toEqual([])
})

test('data that contains itself is an error, not the end of the page', async () => {
  const series: unknown[] = []
  series.push(series, series, series)
  await show('<LineChart :x="[1]" :series="series" />', { series: reactive(series) })
  expect(texts('[role=alert]')[0]).toContain('circular')
  expect(logged[0]).toHaveBeenCalledTimes(1)
  logged[0]!.mockClear()
})

test('a provider follows refs, computed values and changes in place', async () => {
  const isGerman = ref(false)
  const theme = reactive<Record<string, string>>({ color1: '#111111' })
  const text = ref({ showTable: 'Table' })
  const mode = ref<string>()
  await show(
    `<ChartProvider :theme="theme" :text="text" :mode="mode">
      <ChartProvider :locale="locale"><LineChart v-bind="data" /></ChartProvider>
    </ChartProvider>`,
    {
      theme: theme as Theme,
      text,
      mode,
      locale: computed(() => (isGerman.value ? 'de-DE' : 'en-US')),
      data: { ...line(), series: [{ name: 's', values: [1.5, 2, 3] }] },
    },
  )
  const { style } = find('figure')
  theme.color1 = '#222222'
  text.value.showTable = 'Tabelle'
  mode.value = 'dark'
  isGerman.value = true
  await settled()
  expect(style.getPropertyValue('--tc-c1')).toBe('#222222')
  expect(style.getPropertyValue('color-scheme')).toBe('dark')
  expect(find('.tc-tool').title).toBe('Tabelle')
  press('ArrowRight')
  expect(texts('.tc-tooltip .tc-value')).toEqual(['1,5'])
  text.value = { showTable: 'Daten' }
  await settled()
  expect(find('.tc-tool').title).toBe('Daten')
})

test('KeepAlive keeps a chart, which does nothing meanwhile and then shows what is new', async () => {
  const isShown = ref(true)
  const values = ref([1, 2, 3])
  const mode = ref('light')
  const Page = {
    template: `<div><LineChart :x="[1, 2, 3]" :series="[{ name: 'Web', values }, { name: 'App', values: [1, 1, 1] }]">
      <template #actions><Counter /></template>
    </LineChart></div>`,
    setup: () => ({ values }),
  }
  await show(
    '<ChartProvider :mode="mode"><KeepAlive><Page v-if="isShown" /></KeepAlive></ChartProvider>',
    { isShown, mode },
    { Page },
  )
  find('.counter').click()
  find('.tc-legend button').click()
  const figure = find('figure')
  for (let round = 0; round < 2; round++) {
    isShown.value = false
    await settled()
    expect(find('figure')).toBeNull()
    isIdle()
    drawn.splice(0)
    values.value.push(round)
    mode.value = `${round ? 'light' : 'dark'}`
    await settled()
    window.dispatchEvent(new Event('resize'))
    expect(drawn).toEqual([])
    isShown.value = true
    await settled()
    expect(drawn).not.toEqual([])
    expect(find('figure')).toBe(figure)
    expect(figure.style.getPropertyValue('color-scheme')).toBe(mode.value)
    expect(texts('.counter')).toEqual(['1'])
    expect(find('.tc-legend [aria-pressed=true]').textContent).toBe('Web')
    expect(observing).toHaveLength(1)
  }
  // Also when it is gone for good while nobody sees it.
  isShown.value = false
  await settled()
})

test('a chart that leaves with a transition keeps its picture, and does nothing', async () => {
  const isShown = ref(true)
  let finish = () => {}
  await show(
    '<Transition :css="false" @leave="leave"><LineChart v-if="isShown" v-bind="data" /></Transition>',
    { data: line(), isShown, leave: (_: Element, done: () => void) => (finish = done) },
  )
  isShown.value = false
  await settled()
  expect(find('canvas')).not.toBeNull()
  isIdle()
  finish()
  expect(container.querySelector('figure')).toBeNull()
})

test('works in Suspense, and when it is loaded later', async () => {
  let arrive = () => {}
  const Lazy = defineAsyncComponent(
    () =>
      new Promise<Component>((resolve) => (arrive = () => resolve(charts.LineChart as Component))),
  )
  await show(
    `<ChartProvider mode="dark"><Suspense>
      <div><LineChart v-bind="data"><template #actions><Counter /></template></LineChart><Lazy v-bind="data" title="Later" /></div>
      <template #fallback>…</template>
    </Suspense></ChartProvider>`,
    { data: line() },
    { Lazy },
  )
  expect(container.textContent).toBe('…')
  isIdle()
  expect(drawn).toEqual([])
  arrive()
  await new Promise((resolve) => setTimeout(resolve))
  await settled()
  expect(texts('.tc-title')).toEqual(['Later'])
  expect(container.querySelectorAll('canvas')).toHaveLength(2)
  expect([...container.querySelectorAll('figure')].map(({ style }) => style.colorScheme)).toEqual([
    'dark',
    'dark',
  ])
  find('.counter').click()
  await settled()
  expect(texts('.tc-actions .counter')).toEqual(['1'])
})

test('a listener can remove the chart, and its errors go to the app', async () => {
  const isShown = ref(true)
  const failed = vi.fn()
  await show('<LineChart v-if="isShown" v-bind="data" @select="select" />', {
    data: line(),
    isShown,
    select() {
      isShown.value = false
      throw new Error('No')
    },
  })
  app!.config.errorHandler = failed
  press('ArrowRight')
  press('Enter')
  await settled()
  expect(failed).toHaveBeenCalledTimes(1)
  expect(find('figure')).toBeNull()
  isIdle()
})

test('another type in place, and what is no type', async () => {
  const spec = ref<object>({ type: 'gauge' })
  await show('<Chart v-bind="spec" />', { spec })
  expect(texts('[role=alert] span')[0]).toMatch(/^type is "gauge"\. Use one of line, area/)
  spec.value = { type: 'line', ...line() }
  await settled()
  expect(find('canvas')).not.toBeNull()
  drawn.splice(0)
  spec.value = { type: 'pie', parts: [{ label: 'a', value: 1 }] }
  await settled()
  expect([texts('[role=alert]'), texts('.tc-axis')]).toEqual([[], []])
  expect(drawn).not.toEqual([])
})

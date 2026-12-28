// @vitest-environment happy-dom
import { createLibrary, defineComponent, type OpenUIError, Renderer } from '@openuidev/react-lang'
import { readFileSync } from 'node:fs'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'bun:test'
import * as z from 'zod'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { questions } from '../demo/openui/questions.ts'
import { LineChart } from '../src/react/index.ts'
import { ChartRenderer, defineCharts } from '../src/openui/index.ts'
import { chartGuide } from '../src/schema/index.ts'
import { type Drawn, recordedContext } from './recorded-canvas.ts'

const library = createDemoLibrary()

let root: Root
let container: HTMLElement
let drawn: Drawn[]
let errors: OpenUIError[]

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
  const canvas = recordedContext()
  drawn = canvas.drawn
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas.context as never)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  errors = []
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const render = (node: ReactNode) => act(async () => root.render(node))
const show = (response: string, isStreaming = false) =>
  render(
    <ChartRenderer
      library={library}
      response={response}
      isStreaming={isStreaming}
      onError={(all) => (errors = all)}
    />,
  )
const program = (call: string, ...rest: string[]) =>
  ['root = Stack([chart])', `chart = ${call}`, ...rest].join('\n')
const content = () => container.textContent!

test('draws the answers to all questions while they arrive, without an error', async () => {
  for (const { question, answer } of questions) {
    for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      await show(answer.slice(0, answer.length * share), true)
      expect(errors, question).toEqual([])
      expect(container.querySelector('.tc-problem, [role=alert]'), question).toBeNull()
    }
    await show(answer)
    expect(errors, question).toEqual([])
    expect(container.querySelectorAll('figure').length, question).toBeGreaterThan(0)
  }
})

test('a number that may go on is not shown, and a chart is ready before the program is', async () => {
  const start = program('KpiChart("MRR", "currency:USD", mrr)', 'mrr = 12')
  await show(start, true)
  expect(content()).toContain('MRR')
  expect(content()).not.toMatch(/\$|No data/)
  await show(`${start}00\nother = KpiChart("Next", "number", 3`, true)
  expect(content()).toContain('$1,200')
  expect(content()).not.toContain('Next')
})

test('a chart stays as it is while another one arrives', async () => {
  const start = 'root = Stack([a, b])\na = KpiChart("T", "number", v)\nv = 1200\nb = '
  await show(start, true)
  const chart = container.querySelector('.tc-value, figure')!
  const seen: string[] = []
  const watcher = new MutationObserver(() => seen.push(chart.textContent!))
  watcher.observe(chart, { childList: true, subtree: true, characterData: true, attributes: true })
  for (const end of ['PieChart("P', 'PieChart("P", "number", p)\np = [{'])
    await show(start + end, true)
  watcher.disconnect()
  expect(content()).toContain('1,200')
  expect(seen).toEqual([])
})

test('what is wrong is in the chart at once, and reported when the whole text is there', async () => {
  const start = program('KpiChart("MRR", "currency:USD", v)', 'v = 48k', 'other = "te')
  await show(start, true)
  expect(content()).toContain('48k in v is not a finished value')
  expect(errors).toEqual([])
  await show(`${start}xt"`)
  expect(errors).toMatchObject([{ statementId: 'chart', component: 'KpiChart', path: 'value' }])
  expect(errors[0]!.hint).toContain('Signature: KpiChart(title, format, value, options?)')
  await show(start.replace('48k', '48000'))
  expect(errors).toEqual([])
  expect(content()).toContain('$48,000')
})

test('data without end is an error in its chart, and the others stay', async () => {
  const [open, closed] = ['['.repeat(20_000), ']'.repeat(20_000)]
  const names = Array.from({ length: 5000 }, (_, index) => `v${index} = [v${index + 1}]`)
  const tooDeep = 'value is nested too deeply'
  for (const [value, isStreaming, message] of [
    [open, true, tooDeep],
    [open, false, 'KpiChart(…) has no end'],
    [`${open}${closed})`, true, tooDeep],
    [`${open}${closed})`, false, tooDeep],
    ['{a: '.repeat(20_000), true, tooDeep],
    [`v0)\n${names.join('\n')}`, false, tooDeep],
    // OpenUI would give up on the whole program.
    [`v)\nv = ${open}`, true, tooDeep],
    [`v)\nv = ${open}${closed}`, true, tooDeep],
    [`v)\nv = ${open}${closed}`, false, tooDeep],
    [`v)\nv = ${'{a: '.repeat(20_000)}`, true, tooDeep],
    [`v)\nv = ${'-'.repeat(20_000)}`, false, '… in v is not a finished value'],
    [`v)\nv = 1${' + 1'.repeat(20_000)}`, false, '… in v is not a finished value'],
    [`48k, v)\nv = ${open}${closed}`, false, '48k is not a finished value'],
  ] as const) {
    const fine = 'b = KpiChart("Fine", "number", 7)'
    await show(
      `root = Stack([b, a])\n${fine}\na = KpiChart("Deep", "number", ${value}`,
      isStreaming,
    )
    expect(content()).toContain('Fine7')
    expect(content()).toContain(message)
    expect(errors).toHaveLength(isStreaming ? 0 : 1)
  }
})

test('without its own renderer a chart says what it needs', async () => {
  const text = program('KpiChart("MRR", "currency:USD", 48,200)')
  await render(<Renderer library={library} response={text} />)
  expect(content()).toContain('Charts need the ChartRenderer of @tamiar/charts/openui')
  expect(content()).not.toContain('48')
})

test('an answer that ends too early is an error, not a chart of what is there', async () => {
  await show(program('PieChart("Plans", "number", [{label: "Pro", value: 3}, {label: "Te'))
  expect(errors).toMatchObject([{ statementId: 'chart' }])
  expect(errors[0]!.hint).toContain('Write PieChart(…) again, to its end.')
  expect(content()).toContain('PieChart(…) has no end')
  expect(drawn).toEqual([])
})

test('a height that is not valid is reported, and the chart has its default', async () => {
  const data = '"number", ["Mon"], [{name: "Web", values: [1]}]'
  await show(program(`LineChart("Visits", ${data}, {height: 10000000})`))
  expect(errors).toMatchObject([{ path: 'options.height', message: 'height is 10000000' }])
  expect(container.querySelector('figure')!.style.minHeight).toBe('320px')
  expect(drawn).not.toEqual([])
})

test('gives what is wrong to the host, with the signature, and takes it back', async () => {
  const wrong = program(
    'LineChart("Visits", "visits", ["Mon", "Tue"], [{name: "Web", values: [1, 2]}], {stackd: true})',
  )
  await show(wrong)
  expect(errors).toMatchObject([
    { component: 'LineChart', path: 'format', statementId: 'chart' },
    { path: 'options.stackd', message: 'stackd is not a prop of line' },
  ])
  expect(errors[0]!.hint).toContain('LineChart(title, format, x, series, options?)')
  await show(wrong.replace('"visits"', '"number"').replace(', {stackd: true}', ''))
  expect(errors).toEqual([])
  // What OpenUI finds comes along.
  await show('root = Stack([PieChrt("T"), PieChart("T", "number", nowhere)])')
  expect(errors.map(({ message }) => message)).toEqual([
    expect.stringContaining('Unknown component "PieChrt"'),
    'nowhere is not defined',
  ])
})

test('a program can neither choose a theme nor anything else that is for code', async () => {
  const options = `{theme: {color1: "#ff0000"}, mode: "dark", className: "own", error: "Mine"}`
  const response = program(
    `BarChart("Sales", "number", ["a"], [{name: "s", values: [1]}], ${options})`,
  )
  for (const text of [response, `${response}\nrest = "`]) {
    await show(text, text !== response)
    const figure = container.querySelector<HTMLElement>('figure')!
    expect(figure.outerHTML).not.toMatch(/ff0000|color-scheme|own|Mine/)
    expect(figure.querySelector('.tc-surface')).not.toBeNull()
  }
  await show(response)
  expect(errors.map(({ path }) => path)).toEqual(
    ['theme', 'mode', 'className', 'error'].map((name) => `options.${name}`),
  )
})

test('the rest of a program can compute, query and use variables', async () => {
  const text = `root = Stack([total, chart, wrong, $tab == "a" ? shown : hidden])
$tab = "a"
total = Text("Total " + @Sum(data.rows.v) + " in 2026-01")
chart = KpiChart("Finished", "number", 77)
wrong = KpiChart("Computed", "number", @Sum(data.rows.v))
shown = KpiChart("Shown", "number", 5)
hidden = KpiChart("Hidden", "number", 6)
data = Query("orders", {tab: $tab}, {rows: []})`
  const orders = vi.fn(async () => ({ rows: [{ v: 5 }, { v: 7 }] }))
  await render(
    <ChartRenderer
      library={library}
      response={text}
      toolProvider={{ orders }}
      onError={(all) => (errors = all)}
    />,
  )
  await act(async () => {})
  expect(orders).toHaveBeenCalledWith({ tab: 'a' })
  expect(content()).toMatch(/Total 12 in .*Finished77.*Shown5/)
  expect(content()).not.toContain('Hidden')
  expect(errors).toMatchObject([
    { statementId: 'wrong', message: '@Sum(data.rows.v) is not a finished value' },
  ])
  expect(errors[0]!.hint).toMatch(/^Charts take finished values only. Write the result itself/)
})

test('a component of the host draws what a tool gives, as in the README', async () => {
  const OrdersChart = defineComponent({
    name: 'OrdersChart',
    description: 'Orders per day, from the tool orders',
    props: z.object({ rows: z.array(z.object({ day: z.string(), count: z.number() })) }),
    component: ({ props: { rows } }) => (
      <LineChart
        title="Orders"
        x={rows.map(({ day }) => day)}
        series={[{ name: 'Orders', values: rows.map(({ count }) => count) }]}
      />
    ),
  })
  const own = library.extend({
    components: { add: [{ component: OrdersChart, slots: ['Stack'] }] },
  })
  const rows = [
    { day: 'Mon', count: 5 },
    { day: 'Tue', count: 7 },
  ]
  const text = program('OrdersChart(orders.rows)', 'orders = Query("orders", {}, {rows: []})')
  await render(
    <ChartRenderer
      library={own}
      response={text}
      toolProvider={{ orders: async () => ({ rows }) }}
      onError={(all) => (errors = all)}
    />,
  )
  await act(async () => {})
  expect(content()).toContain('Mon')
  expect(errors).toEqual([])
})

test('a component of the host can have the name of a chart that is not used', async () => {
  const MapChart = defineComponent({
    name: 'MapChart',
    description: '',
    props: z.object({ places: z.number() }),
    component: ({ props }) => <p>{props.places} places</p>,
  })
  const { components } = defineCharts(['line'])
  const own = createLibrary({ components: [MapChart, ...components] })
  await render(<ChartRenderer library={own} response="root = MapChart(1 + 2)" />)
  expect(content()).toBe('3 places')
})

test('the prompt has the chosen types only, and stays short', () => {
  const prompt = createDemoLibrary(['line', 'kpi', 'table']).prompt()
  expect(prompt).toContain(
    'KpiChart(title: string | null, format: Format, value: number | null, options?: {',
  )
  expect(prompt).not.toMatch(/PieChart|FunnelChart|Steps|cohort/)
  const base = createDemoLibrary([]).prompt().length
  expect(prompt.length - base).toBeLessThan(4000)
  expect(library.prompt().length - base).toBeLessThan(13_500)
  expect(defineCharts(['retention-curve']).components.map(({ name }) => name)).toEqual([
    'RetentionCurveChart',
  ])
})

test('what most charts take is explained without types, before the exceptions', () => {
  const prompt = library.prompt()
  expect(prompt).toContain('- x: ISO dates')
  expect(prompt).toContain('- x (KpiChart): ')
  expect(prompt).toContain('- x (LifecycleBarChart): ISO dates of the periods')
  // Other charts have such nodes without the rule.
  expect(prompt).toContain('- nodes (MetricTreeChart): Only the top metric')
})

test('every signature has the texts of a chart, as models forget them otherwise', () => {
  const calls = library.prompt().match(/^\w+Chart\(.*/gm)!
  expect(calls).toHaveLength(23)
  for (const call of calls) expect(call).toContain('description?: string, footnote?: string')
})

test('data that several types share has one name, whichever of them are chosen', () => {
  const all = library.prompt()
  for (const [call, types] of [
    ['x: Periods, series: Cohorts', ['retention-heatmap', 'retention-curve']],
    ['nodes: MetricNodes, links: MetricLinks', ['metric-tree', 'tree', 'network']],
  ] as const) {
    for (const type of types) expect(createDemoLibrary([type]).prompt(), type).toContain(call)
    expect(all.split(call)).toHaveLength(types.length + 1)
  }
})

test('the guide has every type and how to give years', () => {
  expect(chartGuide(['line'])).toContain('- line: Change over an ordered x')
  expect(chartGuide(['line'])).toMatch(/format year/)
  expect(
    chartGuide()
      .split('\n')
      .filter((line) => /^- [a-z-]+: /.test(line)),
  ).toHaveLength(23)
})

test('llms.txt has the current guide', () => {
  expect(readFileSync('llms.txt', 'utf8')).toContain(chartGuide())
})

// @vitest-environment happy-dom
import {
  action,
  defineComponent,
  type OpenUIError,
  Renderer,
  useTriggerAction,
} from '@openuidev/react-lang'
import { readFileSync } from 'node:fs'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as z from 'zod'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { questions } from '../demo/openui/questions.ts'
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
  const start = program('NumberChart("MRR", "currency:USD", mrr)', 'mrr = 12')
  await show(start, true)
  expect(content()).toContain('MRR')
  expect(content()).not.toMatch(/\$|No data/)
  await show(`${start}00\nother = NumberChart("Next", "number", 3`, true)
  expect(content()).toContain('$1,200')
  expect(content()).not.toContain('Next')
})

test('data in a variable is never drawn in part, nor reported as missing', async () => {
  const sum = program('NumberChart("MRR", "currency:USD", @Sum($plans))', '$plans = [26400, 17300]')
  const line = program(
    'LineChart("Visits", "number", $days, [{name: "S", values: [1, 2]}])',
    '$days = ["a", "b"]',
  )
  const calls: OpenUIError[][] = []
  const alerts: Node[] = []
  const watcher = new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (/cannot be drawn|No data/.test(node.textContent ?? '')) alerts.push(node)
      }
    }
  })
  watcher.observe(container, { childList: true, subtree: true })
  for (const text of [sum, line]) {
    for (let end = 1; end <= text.length; end++) {
      await render(
        <ChartRenderer
          library={library}
          response={text.slice(0, end)}
          isStreaming={end < text.length}
          onError={(all) => calls.push(all)}
        />,
      )
      if (end < text.length) expect(content()).not.toMatch(/\$/)
    }
    expect(content()).toMatch(text === sum ? /\$43,700/ : /ab/)
  }
  watcher.disconnect()
  expect(alerts).toEqual([])
  expect(calls).toEqual([])
  // Before any effect has run, variables have no value yet.
  const page = renderToString(<ChartRenderer library={library} response={line} />)
  expect(page).toContain('Visits')
  expect(page).not.toContain('role="alert"')
})

test('a chart with its variable set stays while another variable arrives', async () => {
  const start = 'root = Stack([a])\na = NumberChart("T", "number", $a)\n$a = 1200\n$b = ['
  await show(start, true)
  const chart = container.querySelector('.tc-value, figure')!
  const seen: string[] = []
  const watcher = new MutationObserver(() => seen.push(chart.textContent!))
  watcher.observe(container, { childList: true, subtree: true, characterData: true })
  for (const end of ['1, ', '1, 2, ', '1, 2]\n']) await show(start + end, true)
  watcher.disconnect()
  expect(content()).toContain('1,200')
  expect(seen).toEqual([])
})

test('what is wrong is reported when the whole text is there', async () => {
  const start = `${program('PieChart("T", "number", [{label: "A", value: -1}])')}\n`
  await show(`${start}other = "te`, true)
  expect(errors).toEqual([])
  await show(start)
  expect(errors).toMatchObject([{ path: 'parts[0].value' }])
})

test('a plain Renderer shows no values until the program is complete', async () => {
  const text = program('NumberChart("MRR", "currency:USD", mrr)', 'mrr = 12')
  await render(<Renderer library={library} response={text} isStreaming />)
  expect(content()).toContain('MRR')
  expect(content()).not.toContain('$')
  await render(<Renderer library={library} response={`${text}00`} />)
  expect(content()).toContain('$1,200')
})

test('an answer that ends too early is an error, not a chart of what is there', async () => {
  await show(program('PieChart("Plans", "number", [{label: "Pro", value: 3}, {label: "Te'))
  expect(errors).toMatchObject([{ statementId: 'chart', hint: 'Write chart again, to its end.' }])
  expect(content()).toContain('chart has no end')
  expect(drawn).toEqual([])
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
  await show(program('NumberChart("MRR", "currency:USD", 48,200)'))
  expect(errors).toMatchObject([
    {
      message: '48,200 can be read in two ways',
      hint: 'Write 48200 for one number, or 48, 200 for several.',
    },
  ])
  expect(content()).not.toContain('$48')
  await show(program('PieChart("T", "number", parts)'))
  expect(errors).toMatchObject([{ message: 'chart uses parts, which is not defined' }])
  await show(`${program('Text("Hi")')}\nplans = PieChart("T", "number", [])`)
  expect(errors).toMatchObject([{ severity: 'warning', statementId: 'plans' }])
  await show(program('PieChrt("T", "number", [])'))
  expect(errors[0]!.message).toContain('Unknown component "PieChrt"')
  await show(program('PieChart("T", "number", [], {total: 1}, {legend: true})'))
  expect(errors[0]!.hint).toContain('PieChart(title, format, parts, options?)')
  await show('chart = PieChart("T", "number", [])')
  expect(errors.map(({ hint }) => hint)).toEqual([
    'Start with a statement root = …, which calls Stack.',
  ])
})

test('data of a tool is awaited, then drawn', async () => {
  const text = program(
    'BarChart("Orders", "number", data.rows.day, [{name: "Orders", values: data.rows.orders}])',
    'data = Query("orders", {}, {rows: []})',
  )
  let answer: (data: unknown) => void
  const orders = () => new Promise((resolve) => (answer = resolve))
  const node = (
    <ChartRenderer
      library={library}
      response={text}
      toolProvider={{ orders }}
      onError={(all) => (errors = all)}
    />
  )
  await render(node)
  expect(errors).toEqual([])
  await act(async () =>
    answer({
      rows: [
        { day: 'Mon', orders: 5 },
        { day: 'Tue', orders: 7 },
      ],
    }),
  )
  expect(content()).toContain('Mon')
  expect(errors).toEqual([])
})

/** A tool whose answers come when the test says so. */
function createTool() {
  const calls: { args: unknown; answer: (data: unknown) => void; fail: (error: Error) => void }[] =
    []
  const tool = (args: unknown) =>
    new Promise<unknown>((answer, fail) => calls.push({ args, answer, fail }))
  return { tool, calls }
}
/** Every text that was on the page, also for one frame only. */
function watchTexts() {
  const texts: string[] = []
  const watcher = new MutationObserver(() => texts.push(content()))
  watcher.observe(container, { childList: true, subtree: true, characterData: true })
  return texts
}
const isBusy = () => container.querySelector('figure')!.getAttribute('aria-busy') === 'true'

const Button = defineComponent({
  name: 'Button',
  description: '',
  props: z.object({ label: z.string(), action: action() }),
  component: function Button({ props }) {
    const trigger = useTriggerAction()
    return <button onClick={() => trigger(props.label, undefined, props.action)}>go</button>
  },
})
const withButton = library.extend({
  components: { add: [{ component: Button, slots: ['Stack'] }] },
})
const click = (index: number) =>
  act(async () => container.querySelectorAll('button')[index]!.click())

test('a value that is computed from a Query is not there before its first answer', async () => {
  const { tool, calls } = createTool()
  const text = `root = Stack([mrr, other, day, week])
mrr = NumberChart("MRR", "currency:USD", @Sum(sales.rows.v), {previous: 4})
other = NumberChart("Other", "number", 77)
day = Button("Day", @Set($range, "day"))
week = Button("Week", @Set($range, "week"))
$range = "all"
sales = Query("sales", {range: $range}, {rows: []})`
  const node = (response: string, isStreaming: boolean) => (
    <ChartRenderer
      library={withButton}
      response={response}
      isStreaming={isStreaming}
      toolProvider={{ sales: tool }}
      onError={(all) => (errors = all)}
    />
  )
  expect(renderToString(node(text, false))).not.toMatch(/\$0|100%/)
  const texts = watchTexts()
  for (let end = 1; end < text.length; end += 7) await render(node(text.slice(0, end), true))
  await render(node(text, false))
  expect(calls).toHaveLength(1)
  expect(isBusy()).toBe(true)
  expect(texts.length).toBeGreaterThan(2)
  expect(texts.join()).not.toMatch(/\$|%|No data/)
  // It does not hold back others.
  expect(content()).toContain('77')
  await act(async () => calls[0]!.answer({ rows: [{ v: 5 }, { v: 7 }] }))
  expect(content()).toMatch(/\$12.*200%/)
  expect(isBusy()).toBe(false)

  // Old data stays while new data is on its way.
  await click(0)
  expect(calls).toHaveLength(2)
  expect(content()).toContain('$12')
  expect(isBusy()).toBe(true)
  await act(async () => calls[1]!.answer({ rows: [{ v: 20 }] }))
  expect(content()).toContain('$20')

  // After two changes in a row OpenUI has nothing but the default again.
  texts.length = 0
  await click(1)
  await act(async () => container.querySelectorAll('button')[0]!.click())
  expect(texts.join()).not.toMatch(/\$0/)
  await act(async () => calls[2]!.answer({ rows: [] }))
  expect(errors).toEqual([])
})

test('an answer that is the same as the default is drawn', async () => {
  const { tool, calls } = createTool()
  const text = program(
    'NumberChart("Orders", "number", @Count(orders.rows))',
    'orders = Query("orders", {}, {rows: []})',
  )
  await render(<ChartRenderer library={library} response={text} toolProvider={{ orders: tool }} />)
  expect(isBusy()).toBe(true)
  expect(content()).not.toContain('0')
  await act(async () => calls[0]!.answer({ rows: [] }))
  expect(content()).toContain('0')
  expect(isBusy()).toBe(false)
})

test('a tool that fails is an error in the chart, until it answers', async () => {
  const { tool, calls } = createTool()
  const text = `root = Stack([mrr, again])
mrr = NumberChart("MRR", "currency:USD", @Sum(sales.rows.v))
again = Button("Again", @Run(sales))
sales = Query("sales", {}, {rows: []})`
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const node = (sales: string) => (
    <ChartRenderer
      library={withButton}
      response={text}
      toolProvider={{ [sales]: tool }}
      onError={(all) => (errors = all)}
    />
  )
  const texts = watchTexts()
  await render(node('sales'))
  await act(async () => calls[0]!.fail(new Error('no connection')))
  expect(content()).toContain('Query "sales" failed: no connection')
  expect(errors).toMatchObject([{ code: 'tool-error', statementId: 'sales' }])
  await click(0)
  expect(content()).not.toContain('no connection')
  await act(async () => calls[1]!.answer({ rows: [{ v: 5 }] }))
  expect(content()).toContain('$5')
  expect(texts.join()).not.toContain('$0')
  // The old data is still true when a later call fails.
  await click(0)
  await act(async () => calls[2]!.fail(new Error('no connection')))
  expect(content()).toContain('$5')

  await act(async () => root.unmount())
  root = createRoot(container)
  await render(node('orders'))
  expect(errors).toMatchObject([{ code: 'tool-not-found', hint: 'Available tools: orders' }])
})

test('takes tools from an MCP client', async () => {
  const text = program(
    'NumberChart("MRR", "currency:USD", @Sum(sales.v))',
    'sales = Query("sales", {year: 2026}, [])',
  )
  const callTool = vi.fn(async () => ({ content: [{ type: 'text', text: '[{"v": 5}]' }] }))
  await render(<ChartRenderer library={library} response={text} toolProvider={{ callTool }} />)
  await act(async () => {})
  expect(callTool).toHaveBeenCalledWith({ name: 'sales', arguments: { year: 2026 } })
  expect(content()).toContain('$5')
})

test('what is missing in the data of a tool counts as 0, as the README says', async () => {
  for (const [text, data] of [
    ['@Sum(sales.rows.w)', 'sales = Query("sales", {}, {rows: []})'],
    ['@Sum(sale.data.v)', 'sale = Mutation("sales", {})'],
  ] as const) {
    await render(
      <ChartRenderer
        library={library}
        response={program(`NumberChart("MRR", "currency:USD", ${text})`, data)}
        toolProvider={{ sales: async () => ({ rows: [{ v: 5 }] }) }}
        onError={(all) => (errors = all)}
      />,
    )
    await act(async () => {})
    expect(content(), text).toContain('$0')
    expect(errors, text).toEqual([])
  }
})

test('a $variable that only the host sets is awaited', async () => {
  const text = program('NumberChart("Goal", "number", $goal * 2)')
  const node = (initialState?: Record<string, unknown>) => (
    <ChartRenderer library={library} response={text} {...(initialState && { initialState })} />
  )
  expect(renderToString(node({ $goal: 21 }))).not.toMatch(/>0</)
  const texts = watchTexts()
  await render(node())
  expect(isBusy()).toBe(true)
  await render(node({ $goal: 21 }))
  expect(content()).toContain('42')
  expect(texts.join()).not.toMatch(/Goal0/)
})

test('programs that OpenUI computes wrongly without a word are errors, not charts', async () => {
  const data = 'd = [{n: "x", v: 5}]'
  const wrong: [text: string, message: string][] = [
    [program('NumberChart("A", "number", v)', 'v = (4500-30) * 2'), '4500-30 can be read in two'],
    [program('NumberChart("A", "number", v)', 'v = Sum([1200, 300])'), 'Sum(…) is a function'],
    [program('NumberChart("A", "number", Sum([1, 2]))'), 'Sum(…) is a function'],
    [
      program(
        'BarChart("A", "number", ["a", "b"], [s])',
        's = {name: "S", values: [Round(48.6), 3]}',
      ),
      'Round(…) is a function',
    ],
    [
      program('NumberChart("A", "number", 5, {trend: [1,200, 1,300, 1,400]})'),
      '1,200 can be read in two ways',
    ],
    [program('NumberChart("A", "number", @Sum(d.w))', data), 'There is no field w'],
    [
      program('PieChart("A", "number", @Each(d, "d", {label: d.n, value: d.v}))', data),
      'd, which is a statement already',
    ],
  ]
  for (const [text, message] of wrong) {
    await show(text)
    expect(errors, text).toHaveLength(1)
    expect(errors[0]!.message, text).toContain(message)
    expect(errors[0]!.hint, text).toBeTruthy()
    expect(container.querySelector('.tc-value'), text).toBeNull()
    expect(content(), text).toContain(message)
  }
  // Other components stay, also without what was not read.
  await show('root = Stack([Text(48k), Text("Hi"), NumberChart("A", "number", 5)])')
  expect(errors).toHaveLength(1)
  expect(errors[0]!.message).toBe('48k is not a number')
  await show(program('NumberChart("A", "number", @Median([1, 2]))'))
  expect(errors.find(({ code }) => code === 'unknown-function')!.hint).toContain('@Avg')
})

test('the prompt has the chosen types only, and stays short', () => {
  const prompt = createDemoLibrary(['line', 'number', 'table']).prompt()
  expect(prompt).toContain(
    'NumberChart(title: string | null, format: Format, value: number | null, options?: {',
  )
  expect(prompt).not.toMatch(/PieChart|FunnelChart|Steps|cohort/)
  const base = createDemoLibrary([]).prompt().length
  expect(prompt.length - base).toBeLessThan(4000)
  expect(library.prompt().length - base).toBeLessThan(14_000)
  expect(defineCharts(['retention-curve']).components.map(({ name }) => name)).toEqual([
    'RetentionCurveChart',
  ])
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

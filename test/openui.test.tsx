// @vitest-environment happy-dom
import { type OpenUIError, Renderer } from '@openuidev/react-lang'
import { readFileSync } from 'node:fs'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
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
  expect(errors).toMatchObject([{ path: 'options', message: 'options is 200' }])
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

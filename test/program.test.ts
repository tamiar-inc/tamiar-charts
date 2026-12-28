import { expect, test } from 'bun:test'
import { questions } from '../demo/openui/questions.ts'
import { writeProgram } from '../demo/openui/write-program.ts'
import { stories } from '../demo/stories.ts'
import { type ChartSpec, validate } from '../src/schema/index.ts'
import { randomProgram } from './random-program.ts'
import { leaves, read, readCharts } from './read-charts.ts'

/** A chart with one value, and what else the program has. */
const programOf = (value: string, rest = '') =>
  `root = Stack([a])\na = KpiChart("A", "number", ${value})${rest}`
const problemOf = (source: string, isStreaming = false) => {
  const { problem } = readCharts(source, isStreaming)[0]!
  return problem && `${problem.message}. ${problem.fix}`
}
const specOf = (source: string, isStreaming = false) => {
  const [chart] = readCharts(source, isStreaming)
  expect(chart!.problem, source).toBeUndefined()
  return chart!.spec
}
/** The items of a list that is not complete. */
const partOf = (list: string) =>
  specOf(`a = LineChart("A", "number", x, [])\nx = ${list}`, true).x as unknown[]

test('answers to ten questions of product people are right', () => {
  expect(questions).toHaveLength(10)
  for (const { question, answer } of questions) {
    const charts = readCharts(answer)
    expect(charts.length, question).toBeGreaterThan(0)
    for (const { spec, problem, isComplete } of charts) {
      expect([problem, isComplete], question).toEqual([undefined, true])
      expect(validate(spec), `${question} ${JSON.stringify(spec)}`).toMatchObject({ ok: true })
    }
  }
})

test('every type can be written with short calls, wherever its data stands', () => {
  for (const { name, chart } of Object.values(stories).flat()) {
    const result = validate(chart)
    if (!result.ok || JSON.stringify(chart).length > 20_000) continue
    for (const style of ['inline', 'after', 'backwards'] as const) {
      const spec = specOf(writeProgram(chart as ChartSpec, style))
      expect(validate(spec), `${chart.type} ${name} ${style}`).toEqual(result)
    }
  }
})

test('a value that may be cut off is never there, wherever it stands in the program', () => {
  for (const [type, list] of Object.entries(stories)) {
    const charts = list.filter(({ chart }) => validate(chart).ok)
    const sizes = charts.map(({ chart }) => JSON.stringify(chart).length)
    const chart = charts[sizes.indexOf(Math.min(...sizes))]!.chart as ChartSpec
    for (const style of ['inline', 'after', 'backwards'] as const) {
      const source = writeProgram(chart, style)
      const complete = new Map(leaves(specOf(source)))
      let known = 0
      for (let end = 1; end < source.length; end++) {
        const at = `${type} ${style}: ${source.slice(0, end)}`
        for (const { spec, problem, isComplete } of readCharts(source.slice(0, end), true)) {
          const found = [...leaves(spec)]
          expect(problem, at).toBeUndefined()
          if (isComplete) expect(new Map(found), at).toEqual(complete)
          for (const [path, value] of found) {
            const right = complete.get(path)
            const isGrowing =
              typeof value === 'string' && /title|label|name|description|footnote/i.test(path)
            if (!isGrowing || !String(right).startsWith(value)) expect(value, at).toBe(right)
          }
          known = Math.max(known, found.length)
        }
      }
      // It does arrive bit by bit.
      expect(known, `${type} ${style}`).toBeGreaterThanOrEqual(complete.size - 1)
    }
  }
})

test('an item ends at its comma or bracket, a statement where the next one starts', () => {
  expect(partOf('["a", "b"')).toEqual(['a'])
  expect(partOf('[1, 2]')).toEqual([1, 2])
  expect(partOf('[2026, 20')).toEqual([2026])
  // The third would stand in the place of the second.
  expect(partOf('["a", b, "c"]')).toEqual(['a'])
  const value = (end: string) => readCharts(programOf('v', `\nv = 12${end}`), true)[0]!
  for (const end of ['', '\n', '00', ' ', '\n  ', ' /', ' // so']) {
    expect(value(end), end).toMatchObject({ isComplete: false, problem: undefined })
    expect(value(end).spec, end).not.toHaveProperty('value')
  }
  for (const end of ['\nw =', '\nw', '\n$w = 1', '\n\nThese are']) {
    expect(value(end), end).toMatchObject({ isComplete: true, spec: { value: 12 } })
  }
  const inBlock = '```openui\na = KpiChart("A", "number", v)\nv = 12\n'
  expect(readCharts(`${inBlock}\`\``, true)[0]!.isComplete).toBe(false)
  expect(readCharts(`${inBlock}\`\`\``, true)[0]!.isComplete).toBe(true)
})

test('names grow, other texts and half escapes do not', () => {
  const start = 'a = PieChart(t, "number", [])\nt = '
  expect(specOf(String.raw`${start}"Reve`, true).title).toBe('Reve')
  expect(specOf(String.raw`${start}"A \u26`, true).title).toBe('A ')
  expect(specOf(String.raw`${start}"A \\`, true).title).toBe('A \\')
  for (const [raw, title] of [
    ['A \\\\\\', 'A \\'],
    ['A \\\\\\u0', 'A \\'],
    ['A \\\\u0', 'A \\u0'],
  ] as const) {
    expect(specOf(`${start}"${raw}`, true).title, raw).toBe(title)
  }
  expect(specOf('a = PieChart("A", f, [])\nf = "curr', true)).not.toHaveProperty('format')
})

test('waits for what changes how the data looks', () => {
  const waits = (source: string) => readCharts(source, true)[0]!.mustWait
  expect(waits('a = PieChart("A", "number", [{label: "B", value: 5}]')).toBe(true)
  expect(waits('a = PieChart("A", f, p)\np = [{label: "B", value: 5}]')).toBe(true)
  expect(waits('a = PieChart("A", "number", p, o)\np = [{label: "B", value: 5}]')).toBe(true)
  expect(waits('a = PieChart("A", "number", p)\np = [{label: "B", value: 5}, ')).toBe(false)
})

test('a chart is complete before the rest of the program is', () => {
  const source = 'root = Stack([a, b])\na = KpiChart("A", "number", v)\nv = 12\nb = LineChart("B'
  expect(readCharts(source, true)).toMatchObject([
    { isComplete: true, mustWait: false, statement: 'a' },
    { isComplete: false, mustWait: true, statement: 'b', spec: { title: 'B' } },
  ])
})

test('what is computed or asked for is one error, which says to write the result', () => {
  const data = '\nd = [{v: 5}]\nq = Query("orders", {}, {v: 5})\n$v = 5\ns = @Sum([1, 2])'
  for (const [value, shown] of [
    ['@Sum([1, 2])', '@Sum([1, 2])'],
    ['Sum([1, 2])', 'Sum([1, 2])'],
    ['5 + 3', '5 + 3'],
    ['(5)', '(5)'],
    ['[7][0]', '[7][0]'],
    ['$v', '$v'],
    ['$v == 5 ? 1 : 2', '$v == 5 ? 1 : 2'],
    ['d.v', 'd.v'],
    ['d[0]', 'd[0]'],
    ['q.v', 'q.v'],
    ['q', 'Query("orders", {}, {v: 5}) in q'],
    ['s', '@Sum([1, 2]) in s'],
    ['LineChart("B")', 'LineChart("B")'],
    ['true && 5', 'true && 5'],
  ] as const) {
    const error = `${shown} is not a finished value. Charts take finished values only. Write the result`
    expect(problemOf(programOf(value, data)), value).toContain(error)
  }
  const each = problemOf(`a = PieChart("A", "number", @Each(d, "r", {label: r.n}))${data}`)
  expect(each).toMatch(/^@Each.* is not a finished value/)
})

test('unclear notations are errors that say how to write them', () => {
  const number = 'Write the result as one number in plain digits, with a hyphen as minus'
  const values = `48,200 | 1,5 | -1,048,200.50 | 48 200 | 48'200 | 48_200 | 1.200.000 | 4500 - 30
    | 4500 * 3 | 12% | 48k | $48 | ~500 | 7 of 9 | 10//3 | –5 | −5 | - 5 | --5 | +5 | .5 | 5. | 007
    | 1e999`
  for (const value of values.split(/\s*\|\s*/)) {
    expect(problemOf(programOf(`5, {trend: [1, ${value}, 3]}`)), value).toContain(number)
  }
  const inQuotes = (text: string) =>
    `${text} is not a finished value. Charts take finished values only. Write "${text}" for a date`
  for (const text of ['2026-01', '2026-01-31', '2026-01-31T10:00Z', '4500-30', '12/31/2025']) {
    const problem = problemOf(`a = LineChart("A", "number", [${text}, "b"], [])`)
    expect(problem, text).toContain(inQuotes(text))
  }
  for (const [value, message] of [
    ['value: 5', 'Write only the values, in the order of the signature.'],
    [String.raw`"a \d"`, String.raw`Write \\ for a backslash`],
    ['“Mon”', 'texts in "double quotes"'],
    ['nowhere', 'nowhere is not defined. Add a statement nowhere = …'],
    ['5, 200', 'options is 200'],
    ['5, {value: 6}', 'value is not an option'],
    ['5, {previous: 1,200}', '1,200 is not a finished value'],
    ['5, {previous: 1, previous: 2}', 'options.previous is given twice'],
    ['5, {previous}', 'previous is not a finished value'],
    ['5, {}, 6', 'KpiChart(…) has 5 arguments instead of 4 at most'],
    ['5, {trend: [1,, 2]}', 'options.trend has a comma without a value'],
    ['5, {trend: [1, 2)}', 'mixes its brackets'],
    ['5), {previous: 4}', ', {previous: 4}) stands after KpiChart(…)'],
  ] as const) {
    expect(problemOf(programOf(value)), value).toContain(message)
  }
  expect(problemOf('a = PieChart("A", , [])')).toContain('has a comma without a value')
  expect(problemOf('a = PieChart("A", f, [])\nf =')).toContain('format has no value')
  expect(problemOf(programOf('v', '\nv = 5\nv = 6'))).toContain('v is defined twice')
  expect(problemOf(programOf('v', '\nv = w\nw = v'))).toContain('v uses itself')
})

test('commas without a space separate values, unless others have one', () => {
  const trend = (list: string) => `a = KpiChart("A", "number", 5, {trend: [${list}]})`
  expect(specOf(trend('1,200,1,300')).trend).toEqual([1, 200, 1, 300])
  expect(specOf(trend('1,200,3, 4')).trend).toEqual([1, 200, 3, 4])
  expect(problemOf(trend('1,200, 1,300'))).toContain('1,200 is not a finished value')
  // Until then, nobody knows.
  expect(partOf('[5, 1,')).toEqual([5])
  expect(partOf('[1,200')).toEqual([])
  expect(partOf('[1,480,497.5,')).toEqual([])
  expect(partOf('[1,480,497.5,b')).toEqual([])
  expect(partOf('[1,200]')).toEqual([1, 200])
  expect(partOf('[1,2,3')).toEqual([1, 2])
})

test('an error comes as soon as its value has ended, and an answer that is cut off is one', () => {
  expect(problemOf(programOf('v', '\nv = 48k'), true)).toBeUndefined()
  expect(problemOf(programOf('v', '\nv = 48k\nw'), true)).toContain('48k in v is not')
  for (const [source, what] of [
    ['a = PieChart("A", "number", [{label: "B', 'PieChart(…)'],
    ['a = PieChart("A", "number", p)\np = [{label: "B"', 'p'],
    ['a = PieChart("A", "number", p\np = []', 'PieChart(…)'],
    ['a = PieChart(t, "number", [])\nt = "A', 't'],
  ] as const) {
    expect(problemOf(source), source).toContain(`${what} has no end`)
    expect(problemOf(source), source).toContain(`Write ${what} again, to its end.`)
  }
})

test('texts have the escapes of JSON, in both quotes', () => {
  const title = (raw: string) => specOf(`a = PieChart(${raw}, "number", [])`).title
  expect(title(String.raw`'it\'s \u2603 "\n"'`)).toBe('it\'s ☃ "\n"')
  expect(title(String.raw`"it\'s \"a\" \\ b"`)).toBe('it\'s "a" \\ b')
  expect(title('"two \\"lines\\"\nof text"')).toBe('two "lines"\nof text')
  // Only a text without its end ends before a statement.
  expect(title('"a\nb = 5"')).toBe('a\nb = 5')
})

test('null is a value, also by a name', () => {
  const source = 'a = KpiChart(null, null, 5, {trend: [x, y, 3]})\nx = y\ny = null'
  expect(specOf(source)).toMatchObject({ title: null, trend: [null, null, 3] })
})

test('OpenUI gets the program as it is, with a key in place of what a chart draws', () => {
  const others = [
    'root = Stack([$tab == "a" ? a : b, Text("LineChart(1)"), @Each(q.rows, "r", Text(r.v))])',
    '$tab = "a" // the first',
    'q = Query("orders", {tab: $tab}, {rows: []})',
    'sum = @Sum(q.rows.v) + 48k - 2026-01',
  ].join('\n')
  const nothing = 'null, null, null'
  expect(read(`${others}\na = LineChart("A", "number", [1, 2}, []) # yes\nb = 5`)).toMatchObject({
    text: `${others}\na = LineChart("tamiar-chart-0", ${nothing}) # yes\nb = 5`,
  })
  expect(read('root = Stack([$x?PieChart("A"):!PieChart("B', true).text).toBe(
    'root = Stack([$x?PieChart("tamiar-chart-0", null, null):!PieChart("tamiar-chart-1", null, null)',
  )
  expect(read(others).text).toBe(others)
  const choice = 'root = $tab == "a" ?\nPieChart("A", "number", []) :\nKpiChart("B", "number", 5'
  expect(readCharts(choice, true).map(({ isComplete }) => isComplete)).toEqual([true, false])
  expect(read('Nothing to draw.', true).text).toBe('Nothing to draw.')
})

test('OpenUI does not get data that only charts use, unless it starts or watches there', () => {
  const chart = 'a = LineChart("A", "number", x, [s])'
  const key = 'a = LineChart("tamiar-chart-0", null, null, null)'
  const textOf = (rest: string, isStreaming = false) => read(`${chart}\n${rest}`, isStreaming).text
  expect(textOf('x = [d]\nd = "Mon"\ns = {name: "S"')).toBe(`${key}\nx = null\nd = null\ns = null`)
  for (const rest of [
    'x = [d]\nd = "Mon"\nb = Text(x)',
    'x = [1, 2]\nb = $tab?x:[]',
    'x = $tab\n$tab = "a"\nb = @Count(x)',
    'x = b\nb = Stack([PieChart("B", "number", [])])',
    'y = [1, 2',
  ]) {
    const own = rest.replace(
      'PieChart("B", "number", [])',
      'PieChart("tamiar-chart-1", null, null)',
    )
    expect(textOf(rest), rest).toBe(`${key}\n${own.replace(/^x = b$/m, 'x = null')}`)
  }
  expect(textOf('x = $tab\n$tab = "a"')).toBe(`${key}\nx = null\n$tab = "a"`)
  // What OpenUI cannot read, it does not get, whoever uses it.
  const deep = '['.repeat(3000)
  expect(textOf(`b = Text(x)\nx = ${deep}`, true)).toBe(`${key}\nb = Text(x)\nx = null`)
})

test('many line breaks in an open text take no time', () => {
  for (const line of ['\n', '\n  ', '\r\n']) {
    const start = performance.now()
    readCharts(`a = PieChart("A${line.repeat(200_000)}`, true)
    expect(performance.now() - start).toBeLessThan(2000)
  }
  expect(readCharts('a = PieChart("A\n\n  \n  b = 5')[0]!.problem!.message).toContain('has no end')
})

test('data that is not closed does not take the next statements with it', () => {
  for (const [value, rest] of [
    ['["Mon", "Tue"', 'root = Stack([a])'],
    ['["Mon, "Tue"]', 'root = Stack([a])'],
    ["['Mon, 'Tue']", "root = Stack([Text('b')])"],
    ['"Mon', 'root = Stack([Text("b")])'],
  ]) {
    const { text, charts } = read(`x = ${value}\n${rest}\na = LineChart("A", "number", x, [])`)
    expect(text, value).toBe(`x = null\n${rest}\na = LineChart("tamiar-chart-0", null, null, null)`)
    expect([...charts.values()][0]!.problem, value).toBeDefined()
  }
  // What no chart uses is not touched.
  const own = 'x = ["Mon"\na = PieChart("A", "number", [])'
  expect(read(own).text).toMatch(/^x = \["Mon"\n/)
})

test('other text can stand around a program and between its paragraphs', () => {
  const program = programOf('v', '\nv = 12')
  for (const other of [
    'Here\'s "it":',
    '- 3 of 4 people',
    '這張圖有 3 條線',
    'x == 3',
    '48% more',
  ]) {
    expect(specOf(`${other}\n${program}\n\n${other}`), other).toMatchObject({ value: 12 })
    const inBlock = `${other}\n\`\`\`openui\n${program}\n\`\`\`\n${other}\n\`\`\`js\nv = 5\n`
    expect(specOf(inBlock.replace('v = 5', 'let v')), other).toMatchObject({ value: 12 })
  }
  expect(specOf(`${program}\nThis is it.`)).toMatchObject({ value: 12 })
  expect(specOf(`\`\`\`${program}\n\`\`\``)).toMatchObject({ value: 12 })
  const rows = `a = TableChart("A", "number", [{label: "B"}, {label: "C"}], rows)
rows = [['5" pipe', 3]]`
  for (const code of [program, `${program} // 5" pipe`, `${program} # it's "`, rows]) {
    const message = `Here:\n\`\`\`openui\n${code}\n\`\`\`\nDone.`
    for (const text of [message, message.replaceAll('\n', '\r\n')]) {
      expect(readCharts(text)[0], text).toMatchObject({ isComplete: true, problem: undefined })
      expect(readCharts(text, true)[0], text).toMatchObject({ isComplete: true })
    }
  }
  const two = 'root = Stack([a, Text("one\n```\ntwo")])\na = PieChart("A", "number", [])'
  expect(read(`\`\`\`\n${two}\n\`\`\``).text).toContain('Text("one\n```\ntwo")')
  // It can go on there.
  for (const rest of ['+ 5', '  of 48', '- 5', '? 3', '% 7']) {
    expect(problemOf(`${program}\n${rest}`), rest).toContain('is not a finished value')
  }
})

/** Nine lists of five names, which stand for two million values. */
const nested = Array.from({ length: 9 }, (_, index) => {
  const next = Array.from({ length: 5 }, () => `v${index + 1}`)
  return `v${index} = [${next.join(', ')}]`
})

test('a short program cannot mean more data than a chart can read', () => {
  const often = (name: string) => `[${Array.from({ length: 200 }, () => name).join(', ')}]`
  for (const [value, rest] of [
    ['v0', [...nested, 'v9 = 1']],
    [often('text'), [`text = "${'long '.repeat(2000)}"`]],
  ] as const) {
    const source = [`a = LineChart("A", "number", ${value}, [])`, ...rest].join('\n')
    expect(source.length).toBeLessThan(12_000)
    expect(problemOf(source)).toMatch(
      /^\w+ and other names are used so often .* Use the names of long statements fewer times/,
    )
    expect(problemOf(`${source}\nb = 1`, true)).toBe(problemOf(source))
    expect(readCharts(source)[0]!.problem!.path).toBe('x')
  }
})

test('a chart with data of its own stays when another one means too much', () => {
  const source = [
    'bad = LineChart("B", "number", v0, [])',
    'good = LineChart("G", "number", days, [])',
    'days = [1, 2, 3]',
    ...nested,
    'v9 = 1',
  ].join('\n')
  const [bad, good] = readCharts(source)
  expect(bad!.problem).toBeDefined()
  expect([good!.problem, good!.spec.x]).toEqual([undefined, [1, 2, 3]])
  for (let end = source.indexOf('v0 ='); end < source.length; end++) {
    const { problem, spec } = readCharts(source.slice(0, end), true)[1]!
    expect([problem, spec.x], source.slice(0, end)).toEqual([undefined, [1, 2, 3]])
  }
})

test('charts can share data, and have as much of their own as they need', () => {
  const days = Array.from({ length: 1000 }, (_, index) => index)
  const shared = [
    `days = [${days.join(', ')}]`,
    ...Array.from({ length: 50 }, (_, index) => `c${index} = LineChart("A", "number", days, [])`),
  ]
  const charts = readCharts(shared.join('\n'))
  expect(charts).toHaveLength(50)
  for (const { problem, spec } of charts) expect([problem, spec.x]).toEqual([undefined, days])
  const many = Array.from({ length: 200_000 }, (_, index) => index)
  expect(specOf(`a = LineChart("A", "number", [${many.join(', ')}], [])`).x).toEqual(many)
})

test('a random program has its mistake also where it has no number', () => {
  const { source } = randomProgram(7328, 'wrong')
  expect(readCharts(source).filter(({ problem }) => problem)).toHaveLength(1)
})

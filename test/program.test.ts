import { createParser, createStreamingParser, defineComponent } from '@openuidev/react-lang'
import { expect, test } from 'vitest'
import * as z from 'zod'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { questions } from '../demo/openui/questions.ts'
import { writeProgram } from '../demo/openui/write-program.ts'
import { stories } from '../demo/stories.ts'
import { nameOf } from '../src/openui/arrange.ts'
import { functions, rangeOf } from '../src/openui/functions.ts'
import { readProgram } from '../src/openui/program.ts'
import { CUT } from '../src/openui/statement.ts'
import { type ChartSpec, type ChartType, specSchemas, validate } from '../src/schema/index.ts'

const library = createDemoLibrary()
const parser = createParser(library.toJSONSchema(), library.root)
const typeOf = new Map(Object.keys(specSchemas).map((type) => [nameOf(type as ChartType), type]))

/** The specs of the charts in a program, as the parser gives them to the components. */
function specsOf(text: string): Record<string, unknown>[] {
  const { root, meta } = parser.parse(text)
  // A call that has only begun misses its first argument.
  expect(meta.errors.filter(({ code }) => !/missing|root/.test(code))).toEqual([])
  const children = (root?.props.children ?? []) as { typeName: string; props: object }[]
  return children.flatMap(({ typeName, props }) => {
    const { options, ...rest } = props as Record<string, unknown>
    return typeOf.has(typeName)
      ? [{ type: typeOf.get(typeName), ...rest, ...(options as object) }]
      : []
  })
}

const read = (text: string, isStreaming = true) => {
  const { progressOf, ...program } = readProgram(text, isStreaming)
  return { ...program, text: program.text.replaceAll(CUT, '|'), ...progressOf('a') }
}
const issuesOf = (value: string) =>
  read(`root = Stack([a])\na = ${value}`, false).issues.map(({ message }) => message)

test('answers to ten questions of product people are right', () => {
  expect(questions).toHaveLength(10)
  for (const { question, answer } of questions) {
    const { issues, unused, text } = readProgram(answer, false)
    expect([issues, unused], question).toEqual([[], []])
    for (const spec of specsOf(text)) {
      expect(validate(spec), `${question} ${JSON.stringify(spec)}`).toMatchObject({ ok: true })
    }
  }
})

test('every type can be written with short calls, wherever its data stands', () => {
  for (const { name, chart } of Object.values(stories).flat()) {
    const result = validate(chart)
    if (!result.ok || JSON.stringify(chart).length > 20_000) continue
    for (const style of ['inline', 'after', 'backwards'] as const) {
      const { text, issues } = readProgram(writeProgram(chart as ChartSpec, style), false)
      expect(issues).toEqual([])
      const [spec] = specsOf(text)
      expect(validate(spec), `${chart.type} ${name} ${style}`).toEqual(result)
    }
  }
})

/** Numbers and texts by their place. */
function* leaves(value: unknown, path = ''): Generator<[string, unknown]> {
  if (typeof value !== 'object' || value === null) yield [path, value]
  else for (const [key, item] of Object.entries(value)) yield* leaves(item, `${path}/${key}`)
}

test('a value that may be cut off is never there, wherever it stands in the program', () => {
  for (const [type, list] of Object.entries(stories)) {
    const charts = list.filter(({ chart }) => validate(chart).ok)
    const sizes = charts.map(({ chart }) => JSON.stringify(chart).length)
    const chart = charts[sizes.indexOf(Math.min(...sizes))]!.chart as ChartSpec
    for (const style of ['inline', 'after', 'backwards'] as const) {
      const source = writeProgram(chart, style)
      const complete = new Map(leaves(specsOf(source)[0]))
      let known = 0
      for (let end = 1; end < source.length; end++) {
        const { text, progressOf } = readProgram(source.slice(0, end), true)
        const { isComplete, mustWait, issue } = progressOf('chart')
        const found = [...leaves(specsOf(text)[0] ?? {})]
        const at = `${type} ${style}: ${source.slice(0, end)}`
        expect(issue, at).toBeUndefined()
        if (isComplete && found.length > 0) expect(new Map(found), at).toEqual(complete)
        if (mustWait) continue
        for (const [path, value] of found) {
          if (value === null || (typeof value === 'string' && value.endsWith(CUT))) continue
          if (complete.get(path) !== value) expect([path, value], at).toEqual(complete.get(path))
        }
        known = Math.max(known, found.length)
      }
      // It does arrive bit by bit, unless it is one number.
      if (style === 'after' && type !== 'number') expect(known, type).toBeGreaterThan(3)
    }
  }
})

test('an expression is held back until something ends it', () => {
  const chart = 'root = Stack([a])\na = NumberChart("T", "number", v)\nv ='
  const textOf = (end: string) => read(`${chart}${end}`).text.slice(chart.length)
  for (const end of [
    ' 12',
    ' 12\n',
    ' -',
    ' "a" + 1',
    ' (1 + 2)',
    ' @Sum([1])',
    ' $a == 1\n  ? 5\n',
    ' tru',
    ' [1][',
  ]) {
    expect(read(`${chart}${end}`), end).toMatchObject({ isComplete: false })
    expect(textOf(end), end).not.toMatch(/\d(?!\])/)
  }
  expect(textOf(' 12\nw = 1')).toBe(' 12')
  expect(textOf(' [1, 2')).toBe(' [1')
  expect(textOf(' [1, 2]')).toBe(' [1, 2]')
  expect(textOf(' {b: 1, c')).toBe(' {b: 1')
  expect(textOf(' {b: 1, "c')).toBe(' {b: 1')
  expect(textOf(' "A text')).toBe(' "A text|"')
  expect(textOf(String.raw` "A \u26`)).toBe(' "A |"')
  expect(textOf(' "A \\')).toBe(' "A |"')
  expect(textOf(' "A \\\\')).toBe(' "A \\\\|"')
  // A code block that closes ends it too.
  expect(read('```\nv = 12\n```').text).toBe('v = 12')
  expect(read('```\nv = 12\n``').text).toBe('')
})

test('a chart is complete before the rest of the program is', () => {
  const text = 'root = Stack([a, b])\na = NumberChart("T", "number", v)\nv = 12\nb = LineChart("T'
  const { progressOf } = readProgram(text, true)
  expect(progressOf('a')).toMatchObject({ isComplete: true, mustWait: false })
  // Its options may still say that it looks different.
  expect(progressOf('b')).toMatchObject({ isComplete: false, mustWait: true })
  expect(progressOf()).toMatchObject({ isComplete: false })
})

test('charts inside of another component are ready one after the other', () => {
  const text = 'root = Stack([Text("a"), NumberChart("T", "number", 12), LineChart("T", "number", ['
  const source = readProgram(text, true)
  const { root } = parser.parse(source.text)
  const ids = (root!.props.children as { componentId: string }[]).map((item) => item.componentId)
  expect(ids.map((id) => source.progressOf(id).mustWait)).toEqual([false, false, true])
})

test('follows variables, wherever they are set', () => {
  const chart =
    'root = Stack([a])\na = NumberChart("T", "number", @Sum(@Filter($v, "x", ">", $min)))'
  for (const start of [`${chart}\n$min = 1\n$v = `, `$min = 1\n${chart}\n$v = `]) {
    for (const end of ['', '[', '[{x: 1}, ', '[{x: 1}, {x: 2']) {
      expect(read(start + end), start + end).toMatchObject({ isComplete: false, mustWait: true })
    }
    expect(read(`${start}[{x: 1}]\nw = 1`)).toMatchObject({
      isComplete: true,
      variables: ['$v', '$min'],
    })
  }
  expect(read(`${chart}\n$v = [1]\n`)).toMatchObject({ isComplete: false, mustWait: true })
  // The host or a form can set it.
  expect(issuesOf('NumberChart("T", "number", $range)')).toEqual([])
})

test('waits where a part would give another value or place', () => {
  const waits = (rest: string) => read(`root = Stack([a])\na = ${rest}`).mustWait
  expect(waits('NumberChart("T", "number", @Sum(v))\nv = [1, 2,')).toBe(true)
  expect(waits('NumberChart("T", "number", d.total)\nd = Query("t", {}, {total: 0})\n')).toBe(true)
  // The second row would stand in the place of the first.
  expect(waits('HeatmapChart("T", "number", x, y, [r, s])\ns = [1, 2]\n')).toBe(true)
  expect(waits('HeatmapChart("T", "number", x, y, [r, s])\nr = [1, 2]\n')).toBe(false)
})

test('what is not read has one error, which says how to write it', () => {
  const values: [value: string, message: string][] = [
    ['NumberChart("T", "number", 48k)', '48k is not a number'],
    ['[12%, $48, 1.200.000]', '12% is not a number'],
    ['{value: 1,200}', '1,200 is not a number'],
    ['[48 200]', '48 200 is not a number'],
    ['48,200', '48,200 is not a number'],
    ['[10–20]', '10–20 is not a number'],
    ['–5', '– is not part of a value'],
    ['~500', '~ is not part of a value'],
    ['Text(“Hi”)', '“ is not part of a value'],
    ['12 of 48', 'of follows 12 in a'],
    ['{x: 1}, {x: 2}', ', follows } in a'],
    ['["a" "b"]', '"b" follows "a" without a comma'],
    ['5 +', 'a has no value after +'],
    ['[5 +, 3]', '+ , has no value in it'],
    ['T(title: "T")', 'title: … names an argument'],
    ['T([1, 2}, [])', '} closes a bracket that is not open'],
    ['[1, 2', 'a has no end: a quote or bracket is not closed, or the answer was cut off'],
    ['T(months)', 'a uses months, which is not defined'],
    ['', 'a has no value after ='],
    ['a + 1', 'a uses itself'],
    ['1\na = 2', 'a is defined twice'],
  ]
  for (const [value, message] of values) expect(issuesOf(value), value).toEqual([message])
  expect(issuesOf('@Each(rows, "row", T(row.name, row.value))\nrows = []')).toEqual([])
  expect(issuesOf('T([-1.5e+3, 0.5, 1e6, 3 - 1, true, null,], "48k # 12%") // 3k')).toEqual([])
})

test('a number is never corrected into another one by a hint', () => {
  for (const value of ['48,200', '1,5', '– 5', '10 — 5', '48 200', '1.2k']) {
    const [issue] = readProgram(`a = ${value}`, false).issues
    expect(issue!.fix, value).toMatch(/hyphen/)
    expect(issue!.fix, value).not.toMatch(/Remove/)
  }
})

/** Literal data that the programs below compute with. */
const data = `
d = [{n: "x", v: 5}, {n: "y", v: null}]
o = {a: 5, zero: 0, rows: [{w: 1}]}
q = Query("orders", {}, {rows: []})`
const programOf = (value: string, rest = data) =>
  readProgram(`root = Stack([a])\na = ${value}${rest}`, false, library)
const errorsOf = (value: string, rest?: string) =>
  programOf(value, rest).issues.map(({ message, fix }) => `${message}. ${fix}`)
const expectErrors = (errors: [value: string, error: string][]) => {
  for (const [value, error] of errors) {
    expect(errorsOf(value), value).toHaveLength(1)
    expect(errorsOf(value)[0], value).toContain(error)
  }
}
const expectRight = (values: string[]) => {
  for (const value of values) expect(errorsOf(value), value).toEqual([])
}

test('what can be read in two ways names both', () => {
  const inWays = (text: string, computation: string) =>
    `${text} can be read in two ways. Write "${text}" for a date, a range or another text, or ${computation}`
  expectErrors([
    ['(4500-30) * 2', inWays('4500-30', '4500 - 30 for a difference.')],
    ['4500-30', inWays('4500-30', '4500 - 30')],
    ['4500-30 > 100 ? 1 : 2', inWays('4500-30', '4500 - 30')],
    ['@Sum([4500-30, 10])', inWays('4500-30', '4500 - 30')],
    ['{previous: 1300-13}', inWays('1300-13', '1300 - 13')],
    ['[2026-01, 2026-02]', inWays('2026-01', '2026 - 1')],
    ['2026-01-05', inWays('2026-01-05', '2026 - 1 - 5')],
    ['[18-24, 25-34]', inWays('18-24', '18 - 24')],
    ['1e-5-3', inWays('1e-5-3', '1e-5 - 3')],
    ['12/31/2025', inWays('12/31/2025', '12 / 31 / 2025 for a division.')],
    ['10//3', inWays('10//3', '10 / 3')],
    ['[2026-01-31T10:00Z]', '2026-01-31T10:00Z is not in quotes. Write "2026-01-31T10:00Z".'],
    ['2026-Q1', '2026-Q1 is not in quotes'],
    ['[1,200, 1,300, 1,400]', 'Write 1200 for one number, or 1, 200 for several.'],
    ['[1,200,\n1,300]', '1,200 can be read in two ways'],
    ['[5, -1,048,200.50]', 'Write 1048200.50 for one number, or 1, 048, 200.50 for several.'],
    ['[1,5, 2,7]', 'Write 1.5 for one number, or 1, 5 for several.'],
    ['T("a", 48,200)', '48,200 can be read in two ways'],
    ['@Round(1,234, 2)', '1,234 can be read in two ways'],
    ['[12 -5]', 'Put a comma before -5 for two values, or a space after - to compute.'],
    ['[o.a +5]', 'Put a comma before +5'],
    ['[d [0]]', 'Put a comma before [ for two values'],
    ['5 * 12% - 5', '12% can be read in two ways. Write a share as 0.12'],
    ['[o.a%, 3]', 'a% can be read in two ways'],
    ['1 < o.a < 9', '< compares what is true or false already. Write a < b && b < c'],
    ['!o.a == 3', '== compares what is true or false already'],
    ['{a: 1, a: 2}', 'a stands twice in one { }. Give each prop once.'],
    [String.raw`"a\db"`, String.raw`Write \\d for a backslash, or d without one.`],
  ])
  expectRight([
    '(4500 - 30) * 2',
    '[1e-5, 1E+5, 2 - 1]',
    '(5)-3',
    'o.a-3-o.a',
    '12 -5',
    '[1,200,1,300]',
    '[100,200,300]',
    '[10,20,30, 40]',
    '[1,2,3,\n4,5,6]',
    '@Round(4.5,1)',
    '[d[0], o.a%3]',
    '1 < 2 && 2 < 3 && !($x == 5)',
    '"4500-30, 1,200, 12% - 5"',
  ])
})

test('a list with a comma that may be inside of a number waits for its end', () => {
  const listOf = (end: string) => read(`root = Stack([a])\na = T([${end}`)
  for (const end of ['5, 1,', '5, 1,2', '1,200', '1,200,3', '100,200,300,']) {
    expect(listOf(end).text, end).not.toMatch(/1|2/)
  }
  expect(listOf('1,200,1,300]').text).toContain('[1, 200, 1, 300]')
  expect(listOf('1,2,3,4').text).toContain('[1, 2, 3')
  expect(listOf('1,200, 1').issue).toMatchObject({ message: '1,200 can be read in two ways' })
})

test('functions of OpenUI are known, and are only called as such', () => {
  const prompt = library.prompt({ tools: ['orders'], bindings: true })
  const inPrompt = [...prompt.matchAll(/^@(\w+)\((.*?)\)(?: →| —|$)/gm)].map(
    ([, name, params]) =>
      [name, params!.split(/, (?=\w+\??:)/).map((param) => param.split(':')[0])] as const,
  )
  expect(inPrompt.length).toBeGreaterThan(13)
  for (const [name, params] of inPrompt) {
    const [, most] = rangeOf(functions[name!] ?? '')
    expect(functions, name).toHaveProperty(name!)
    if (most < Infinity) expect(most, name).toBe(params.length)
  }
  for (const name of Object.keys(functions)) {
    expect(errorsOf(`[1, ${name}(d.v)]`), name).toEqual([
      `${name}(…) is a function, not a component. Write @${name}(…).`,
    ])
  }
  expectErrors([
    ['Sum([1200, 300])', 'Write @Sum(…).'],
    ['NumberChart("A", "number", 5, {previous: Avg([1, 2])})', 'Write @Avg(…).'],
    ['sum([1])', 'sum(…) is neither a component nor a function. Write @Sum(…).'],
    ['median ([1])', 'median(…) is neither a component nor a function'],
    ['@Query("t")', 'Write Query(…).'],
    ['@Sum(1, 2)', '@Sum(…) has 2 arguments instead of 1. Write @Sum(numbers). Put several'],
    ['@Max()', '@Max(…) has 0 arguments instead of 1'],
    ['@Filter(d, "n", "==")', '@Filter(…) has 3 arguments instead of 4'],
    ['@Round(1, 2, 3)', 'instead of at most 2'],
    ['@Sum(Query("t").v)', 'Query(…) stands inside of another value. Give it a statement'],
    ['T(@Run(d))', '@Run(…) does not get a Query or Mutation'],
    ['T(Action(@Run(q)))', 'Write Action([ … ]).'],
    ['T(@Set(d, 1))', '@Set(…) does not get a $variable'],
    [
      '@Each(d, "r", LineChart("T", "number", [1], [], {legend: true}, {stacked: true}))',
      'instead of at most 5. Write LineChart(title, format, x, series, options?).',
    ],
  ])
  expectRight([
    '@Sort([3, 1])',
    'T(Action([@Run(q), @Set($a, 1), @Reset($a, $b), @OpenUrl("x"), @ToAssistant("x", {})]))',
  ])
})

/** A component of the host with the name of a function; OpenUI cannot call it either. */
test('no component can have the name of a function', () => {
  const Sum = defineComponent({
    name: 'Sum',
    description: '',
    props: z.object({ of: z.number() }),
    component: () => null,
  })
  const own = library.extend({ components: { add: [Sum] } })
  expect(createStreamingParser(own.toJSONSchema(), 'Sum').set('root = Sum(5)', true).root).toBe(
    null,
  )
})

test('the names of @Each are those of its template only', () => {
  expectErrors([
    ['@Each(d, "d", {label: d.n})', '@Each in a calls its items d, which is a statement already'],
    ['@Each(d, "o", {label: o.n})', 'calls its items o'],
    ['@Each(d, "r", @Each(o.rows, "r", r.w))', 'r is already an item of the @Each around it'],
    ['@Each(d, "$r", 1)', '"$r" is not a name for the items of @Each'],
    ['@Each(d, "a b", 1)', '"a b" is not a name for the items of @Each'],
    ['@Each(d, d.n, 1)', 'd is not a name for the items of @Each'],
    ['[@Each(d, "r", r.n), r.n]', 'r only exists inside of its @Each. Write this value there'],
  ])
  expect(errorsOf('@Each(d, "r", t)', `${data}\nt = {label: r.n}`)).toEqual([
    't uses r, which is not defined. r only exists inside of its @Each. Write this value there, in the template.',
  ])
  expectRight(['@Each(d, "r", @Each(o.rows, "s", {a: r.n, b: s.w}))'])
  expect(programOf('@Each(d, r, r.n)').text).toContain('a = @Each(d, "r", r.n)')
})

test('a computation that would lose a value of literal data is wrong', () => {
  expectErrors([
    ['@Sum(d.w)', 'There is no field w in [{"n":"x"'],
    ['@Sum(d.w)', 'Use one of the fields that are there: n, v.'],
    ['@Sum(d)', '{"n":"x","v":5} would count as 0 in a computation'],
    ['o.b * 2', 'Use one of the fields that are there: a, zero, rows.'],
    ['@Each(d, "r", {label: r.name})', 'There is no field name in {"n":"x","v":5}'],
    ['d.v.x', 'There is no field x in [5,null]'],
    ['d[2].v', 'There is no item [2] in [{"n":"x"'],
    ['d["v"]', 'Write .name for a field of every item'],
    ['o["b"]', 'There is no field b'],
    ['o.a / o.zero', 'A division by 0 would give 0'],
    ['5 % 0', 'A division by 0 would give 0'],
    ['"abc" * 2', '"abc" would count as 0 in a computation'],
    ['d[1].v + 1', 'null would count as 0 in a computation'],
    ['-d[1].v', 'null would count as 0 in a computation'],
    ['"5" + 2', 'Write 5 + 2 without quotes for the sum.'],
    ['"Days: " + d.n', '["x","y"] cannot be a part of a text'],
    ['"2026-02" > "2026-01"', '"2026-02" would count as 0 when it is compared by size'],
    ['@Count(o)', '@Count gets {"a":5'],
    ['@Sum(o.a)', '@Sum gets 5 instead of a list'],
    ['@Avg(d.v)', 'Leave null out: @Avg(@Filter(values, "", "!=", null)).'],
    ['@Max([-5, null])', '@Max would count null as 0'],
    ['@Min([])', '@Min of an empty list would be 0'],
    ['@Sum([null])', '@Sum of nothing but null would be 0'],
    ['@Sum(["1,200"])', '"1,200" would count as 0'],
    ['@Round([1.2, null])', 'null would count as 0'],
    ['@First(@Filter(d, "n", "==", "z"))', '@First gets an empty list'],
    ['@Sort(d, "w")', 'There is no field w'],
    [
      '@Sort(d, "v", "descending")',
      '"descending" is not a direction of @Sort. Use "asc" or "desc".',
    ],
    ['@Sort(q.rows, "v", "DESC")', '"DESC" is not a direction of @Sort'],
    ['@Filter(d, "w", "==", 5)', 'There is no field w'],
    ['@Filter(q.rows, "v", "=", 5)', '"=" is not an operator of @Filter'],
    ['@Filter(q.rows, "day", ">", "2026-01-05")', 'Only == and != can compare texts.'],
    ['@Filter(d, "v", "<", 9)', '@Filter would count null as 0'],
  ])
  expectRight([
    '@Sum(d.v)',
    '@Avg(@Filter(d.v, "", "!=", null))',
    '@Count(@Filter(d, "n", "==", "z"))',
    '@Sum([])',
    'o.zero == 0 ? null : 5 / o.zero',
    'o.zero && 5 / o.zero',
    'd.length + o.rows.w[0] + d[0].n.length',
    '@First(@Sort(d, "v", "desc")).v * 2',
    '@Last(@Sort([3, 1, 2])) / @Count(d)',
    // Only the page knows these.
    '@Sum(q.rows.w) / q.total + $x.y * 5',
    '@Each(q.rows, "r", r.v / $x)',
  ])
  expect(errorsOf('T($v)', '\n$v = [{n: 1}]\nb = @Sum($v.m)\nroot2 = b')).toHaveLength(1)
  expect(errorsOf('T($v)', `\n$v = @Sum(d.w)${data}`)[0]).toContain('no field w')
  // One mistake is one error, wherever it is used.
  expect(errorsOf('T(s, s)', `\ns = @Sum(d.w)${data}`)).toHaveLength(1)
  // Data that has not ended has no missing fields.
  const start = 'root = Stack([a])\na = NumberChart("A", "number", @Sum(d.w))\nd = [{v: 1}, {'
  expect(read(start).issue).toBeUndefined()
  expect(read(`${start}w: 5}]\nb = 1`)).toMatchObject({ issue: undefined, isComplete: true })
})

test('a $variable is set before any tool has answered', () => {
  const expected: [value: string, error: string][] = [
    ['@Sum(q.rows.v)', '$v is set before the Query it uses has an answer'],
    ['Query("t")', '$v cannot be a Query'],
    ['@Median([1])', '$v cannot use @Median'],
  ]
  for (const [value, error] of expected) {
    expect(errorsOf('T($v)', `\n$v = ${value}${data}`)[0], value).toContain(error)
  }
})

test('a $variable changes when one that it needs gets its place before it', () => {
  // While $b can go on, it is written last, and OpenUI computes $a without it.
  const start = '$a = $b + 1\n$b = 2\nc'
  const [before, after] = [read(start), read(`${start} =`)]
  expect(before.text).toBe('$a = $b + 1\n$b = 2')
  expect(read(`${start} = 1`).text).toMatch(/^\$b = 2\n\$a = /)
  expect(before.state.$a).not.toBe(read(`${start} = 1`).state.$a)
  expect(after.state.$b).toBe(before.state.$b)
})

test('a line that nearly is a statement is wrong, and other text is not', () => {
  const messages = (text: string) => readProgram(text, false).issues.map(({ message }) => message)
  const start = 'root = T(a)\na = 5\n'
  for (const name of ['my-data', 'v1$', 'größe', '**b**', 'const b']) {
    expect(messages(`${start}${name} = 6`), name).toEqual([`${name} = … is not a statement`])
    expect(messages(`${name} = 6\n${start}`), name).toEqual([`${name} = … is not a statement`])
  }
  expect(messages(`${start}\nHere a = 5 is meant.\n- a = 5\n\`a = 5\` says it\n3 == 3`)).toEqual([])
})

test('names that OpenUI would not read are written in another way', () => {
  expect(programOf('{true: 1, null: 2}').text).toContain('a = {"true": 1, "null": 2}')
  // It leaves out a name in a list if it stands for null.
  const { root } = parser.parse(
    readProgram(
      'root = Stack([a])\na = NumberChart("A", "number", 5, {trend: [x, y, 3]})\nx = y\ny = null',
      false,
    ).text,
  )
  const [chart] = root!.props.children as { props: { options: { trend: unknown } } }[]
  expect(chart!.props.options.trend).toEqual([null, null, 3])
  expect(errorsOf('o.true')[0]).toContain('true is not the name of a field')
})

test('a text says the same with every notation', () => {
  const text = (raw: string) => {
    const { root } = parser.parse(readProgram(`root = Stack([Text(${raw})])`, false).text)
    return (root!.props.children as { props: { text: string } }[])[0]!.props.text
  }
  expect(text(String.raw`'it\'s \u2603 "\n"'`)).toBe('it\'s ☃ "\n"')
  expect(text(String.raw`"it\'s \"a\" \\ b"`)).toBe('it\'s "a" \\ b')
  expect(text('"two \\"lines\\"\nof text"')).toBe('two "lines"\nof text')
})

test('a chart inside of another component waits only for what it uses', () => {
  const { progressOf } = readProgram(
    `root = Stack([NumberChart("A", "number", 5), NumberChart("B", "number", q.v), $x])\nq = Query("t")`,
    false,
  )
  expect(progressOf('root.0')).toMatchObject({ queries: [], variables: [] })
  expect(progressOf('root.1')).toMatchObject({ queries: ['q'], unset: [] })
  expect(progressOf('root')).toMatchObject({ queries: ['q'], unset: ['$x'] })
})

test('a statement can go on over several lines', () => {
  const { text, issues } = read(
    `a =
  T(v, w)
v = # in euros

  26400 +
  17300 // more
  + .5
w = $x == "all"
  ? [1_200,
  −2, "2026-01-05"]
  : -($y
  .z)`,
    false,
  )
  expect(text).toBe(
    'a = T(v, w)\nv = 26400 + 17300 + 0.5\nw = $x == "all" ? [1200, -2, "2026-01-05"] : -($y.z)',
  )
  expect(issues).toEqual([])
})

test('variables are set in the order in which they need each other', () => {
  expect(read('$a = b\nb = $c + 1\n$c = 2\n', false).text).toBe('$c = 2\n$a = b\nb = $c + 1')
})

test('nothing is wrong at any point of a program that is right', () => {
  const source = `$min = 3
root = Stack([a, b]) # it's all
a = NumberChart("T", "number", −12.50, {previous: -1.5e-3, trend: [1E+5, .5, 1_200, 5 - 3, $min % 2]})
b =
  LineChart('It\\'s \\u2603', "number", ["2026-01-05", "2026-01-12"], [s], {colors: {"a b": 1}})
s = {name: "👍", values: [$min > 2 ? 1 : 2, null]}`
  for (let end = 1; end <= source.length; end++) {
    const { issues, issue } = read(source.slice(0, end), end < source.length)
    expect([issues, issue], source.slice(0, end)).toEqual([[], undefined])
  }
})

test('other text is only allowed outside of a code block', () => {
  const program = 'root = Stack([a])\na = NumberChart("T", "number", v)\nv = @Sum([1, 2])'
  const others = [
    'Here is what I found.',
    '- 3 of 4 people',
    '* Revenue, and 12% more',
    '\n--- 48k',
    '這張圖有 3 條線',
  ]
  for (const other of others) {
    const { text, issues } = readProgram(`It's "this":\n${program}\n${other}`, false)
    expect([text, issues], other).toEqual([program, []])
    expect(readProgram(`${other}\n\`\`\`\n${program}\n\`\`\`\n${other}`, false).issues).toEqual([])
    expect(readProgram(`\`\`\`\n${program}\n${other}\n\`\`\``, false).issues).toHaveLength(1)
  }
  for (const rest of ['* 3 4', '  17300', ', 5', '? 3', '$x 4']) {
    expect(readProgram(`${program}\n${rest}`, false).issues, rest).toHaveLength(1)
  }
  expect(read(`${program}\n- refunds\nrefunds = 1`, false).text).toContain('@Sum([1, 2]) - refunds')
  expect(readProgram('Nothing to draw.', true).text).toBe('Nothing to draw.')
  expect(read('```root = T([1, 2').text).toBe('root = T([1')
  expect(readProgram('a = 1\nroot = Stack([])\n', false).unused).toEqual(['a'])
})

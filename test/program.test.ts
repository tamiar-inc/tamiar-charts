import { createParser } from '@openuidev/react-lang'
import { expect, test } from 'vitest'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { questions } from '../demo/openui/questions.ts'
import { writeProgram } from '../demo/openui/write-program.ts'
import { stories } from '../demo/stories.ts'
import { nameOf } from '../src/openui/arrange.ts'
import { CUT, readProgram } from '../src/openui/program.ts'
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
  −2, 2026-01-05]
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
  LineChart('It\\'s \\u2603', "number", [2026-01-05, 2026-01-12], [s], {colors: {"a b": 1}})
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

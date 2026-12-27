// @vitest-environment happy-dom
import { createParser, type OpenUIError } from '@openuidev/react-lang'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { random } from '../demo/story.ts'
import { ChartRenderer } from '../src/openui/index.ts'
import { readProgram } from '../src/openui/program.ts'
import { randomProgram } from './random-program.ts'

type Drawn = Record<string, unknown> & { title?: string; error?: string; loading?: boolean }
const drawn: Drawn[] = []
vi.mock('../src/chart.tsx', () => ({
  Chart: (props: Drawn) => {
    drawn.push(props)
    return <figure>{props.title}</figure>
  },
}))

const library = createDemoLibrary()
/** More programs: PROGRAMS=5000 bun run test program.random */
const count = Number(process.env.PROGRAMS ?? 100)

function* leaves(value: unknown, path = ''): Generator<[string, unknown]> {
  if (typeof value !== 'object' || value === null) yield [path, value]
  else for (const [key, item] of Object.entries(value)) yield* leaves(item, `${path}/${key}`)
}

const specOf = ({ loading: _loading, error: _error, ...spec }: Drawn) => spec

/** Values that the program does not have at this place; texts may still grow. */
const wrongValues = (props: Drawn, right: object) => {
  const known = new Map(leaves(right))
  return [...leaves(specOf(props))].filter(([path, value]) => {
    const isGrowing = /title|description|label|name/.test(path) && typeof value === 'string'
    if (value === undefined || known.get(path) === value) return false
    if (typeof value === 'number') {
      return (
        Math.abs(value - (known.get(path) as number)) > Math.abs(value) * 1e-9 || !known.has(path)
      )
    }
    return !(isGrowing && String(known.get(path)).startsWith(value))
  })
}

test('at every point of a random program, only values of the finished program are drawn', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  let errors: OpenUIError[] = []
  const show = async (key: number, response: string, isStreaming: boolean) => {
    drawn.length = 0
    await act(async () =>
      root.render(
        <ChartRenderer
          key={key}
          library={library}
          response={response}
          isStreaming={isStreaming}
          onError={(all) => (errors = all.filter(({ severity }) => !severity))}
        />,
      ),
    )
  }
  for (let seed = 1; seed <= count; seed++) {
    const { source, specs, isWrong } = randomProgram(seed, seed % 2 === 0 ? 'wrong' : 'right')
    errors = []
    let shown = 0
    for (let end = 1; end <= source.length; end++) {
      const isStreaming = end < source.length
      await show(seed, source.slice(0, end), isStreaming)
      const at = `${seed}: ${source.slice(0, end)}`
      for (const props of drawn) {
        if (props.error && isWrong) continue
        expect(props.error, at).toBeUndefined()
        const right = specs[props.title?.[0] ?? '']
        const values = right
          ? wrongValues(props, right)
          : [...leaves(props)].filter(([path]) => /value|x|parts/.test(path))
        expect(values, at).toEqual([])
      }
      if (isStreaming) expect(errors, at).toEqual([])
      // What is there stays there.
      const now = document.querySelectorAll('figure').length
      expect(now, at).toBeGreaterThanOrEqual(shown)
      shown = now
    }
    const letters = new Set(
      drawn.filter(({ error, loading }) => !error && !loading).map(({ title }) => title![0]),
    )
    if (isWrong) expect(errors.length, source).toBeGreaterThan(0)
    else {
      expect(errors, source).toEqual([])
      expect([...letters].sort(), source).toEqual(Object.keys(specs))
      for (const props of drawn.filter(({ loading }) => !loading)) {
        expect([...leaves(specOf(props))].length, source).toBe(
          [...leaves(specs[props.title![0]!])].length,
        )
      }
    }
  }
  await act(async () => root.unmount())
}, 600_000)

test('what is read without an error is what the parser of OpenUI reads', () => {
  const parser = createParser(library.toJSONSchema(), library.root)
  const negated = /\{"k":"UnaryOp","op":"-","operand":(-?\d[^}]*)\}/g
  const parse = (text: string) =>
    JSON.stringify(parser.parse(text).root)
      .replace(/"(hasDynamicProps|partial)":\w+/g, '')
      // A minus before a number belongs to the number here.
      .replace(/\{"k":"Num","v":([^}]+)\}/g, '$1')
      .replace(negated, (_match, value: string) => String(-Number(value)))
      .replace(negated, (_match, value: string) => String(-Number(value)))
      .replace(/-0(?![.\d])/g, '0')
  const signs = [
    ',',
    ' ',
    '(',
    ')',
    '[',
    ']',
    '{',
    '}',
    ':',
    '"',
    '-',
    '5',
    ' 7',
    ' x',
    '?',
    '=',
    '~',
    '*',
    '+',
    '/',
    '%',
    '!',
    '-3',
    '\n',
    '.',
    '@',
    '$',
  ]
  /** Each way to write something that is read here, but not by the parser. */
  const corrections = {
    digits: /\d_\d/,
    minus: /−|\n\s*-\d/,
    plus: /(?:^|[-=([,{:?+*/%<>&|!])\s*\+/,
    fraction: /(?<![\w)\]"])\.\d|\d\.(?!\w)/,
  }
  /** Outside of brackets, which are "" here, a line of the parser ends a statement. */
  const lineBreak = /[-=+*/%<>&|.!?:]\s*\n|\n\s*[-+*/%<>&|.=!"]/
  const isCorrected = (text: string) => {
    const texts = /"(?:\\.|[^"\\])*"/g
    // The parser shows the escapes of a text over several lines as they are.
    if (text.match(texts)?.some((own) => /\n/.test(own) && /\\/.test(own))) return true
    let code = text.replace(texts, '""')
    if (Object.values(corrections).some((pattern) => pattern.test(code))) return true
    for (let inner = ''; inner !== code;) {
      inner = code
      code = code.replace(/\([^()[\]{}]*\)|\[[^()[\]{}]*\]|\{[^()[\]{}]*\}/g, '""')
    }
    return lineBreak.test(code)
  }
  let same = 0
  let corrected = 0
  for (let seed = 1; seed <= count * 40; seed++) {
    const next = random(seed * 31 + 7)
    const { source } = randomProgram(seed, 'plain')
    const whole = readProgram(source, false)
    expect(whole.issues, source).toEqual([])
    expect(parse(whole.text), source).toEqual(parse(source))
    const at = Math.floor(next() * source.length)
    const cut = Math.floor(next() * 3)
    const spoiled =
      source.slice(0, at) + signs[Math.floor(next() * signs.length)] + source.slice(at + cut)
    const { text, issues } = readProgram(spoiled, false)
    if (issues.length > 0 || parser.parse(text).meta.errors.length > 0) continue
    if (isCorrected(spoiled)) {
      corrected++
      continue
    }
    same++
    expect(parse(text), spoiled).toEqual(parse(spoiled))
  }
  expect(same).toBeGreaterThan(count)
  expect(corrected).toBeLessThan(same / 4)
}, 600_000)

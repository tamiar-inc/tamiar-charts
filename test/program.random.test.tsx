// @vitest-environment happy-dom
import { createParser, type OpenUIError } from '@openuidev/react-lang'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'bun:test'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { ChartRenderer } from '../src/openui/index.ts'
import { validate } from '../src/schema/index.ts'
import { randomProgram } from './random-program.ts'
import { leaves, readCharts } from './read-charts.ts'

type Drawn = Record<string, unknown> & { title?: string; error?: string; loading?: boolean }
const drawn: Drawn[] = []
vi.mock('../src/react/index.ts', () => ({
  Chart: (props: Drawn) => {
    drawn.push(props)
    return <figure>{props.title}</figure>
  },
}))

const library = createDemoLibrary()
/** More programs: PROGRAMS=5000 bun run test program.random */
const count = Number(process.env.PROGRAMS ?? 100)

const specOf = ({ loading: _loading, error: _error, type: _type, ...spec }: Drawn) => spec

/** Values that the program does not have at this place; texts may still grow. */
const wrongValues = (props: Drawn, right: object) => {
  const known = new Map(leaves(right))
  return [...leaves(specOf(props))].filter(([path, value]) => {
    if (value === undefined || known.get(path) === value) return false
    const isGrowing = props.loading && /title|label|name/i.test(path) && typeof value === 'string'
    return !(isGrowing && String(known.get(path)).startsWith(value))
  })
}

test('at every point of a random program, only values of the finished program are drawn', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  let errors: OpenUIError[] = []
  for (let seed = 1; seed <= count; seed++) {
    const isWrong = seed % 2 === 0
    const { source, specs } = randomProgram(seed, isWrong ? 'wrong' : 'right')
    errors = []
    let shown = 0
    /** By title, what each chart shows by now. */
    const last = new Map<string, Drawn>()
    for (let end = 1; end <= source.length; end++) {
      const isStreaming = end < source.length
      drawn.length = 0
      await act(async () =>
        root.render(
          <ChartRenderer
            key={seed}
            library={library}
            response={source.slice(0, end)}
            isStreaming={isStreaming}
            onError={(all) => (errors = all)}
          />,
        ),
      )
      const at = `${seed}: ${source.slice(0, end)}`
      for (const props of drawn) {
        const letter = props.title?.[0] ?? ''
        const before = last.get(letter)
        if (letter) last.set(letter, props)
        if (props.error && isWrong) continue
        expect(props.error, at).toBeUndefined()
        // Its title may still be to come.
        const candidates = letter ? [specs[letter]!] : Object.values(specs)
        const wrong = candidates.map((right) => wrongValues(props, right))
        expect(wrong.find((values) => values.length === 0) ?? wrong, at).toEqual([])
        // What is there stays there.
        if (isWrong || !before) continue
        expect([...leaves(props)].length, at).toBeGreaterThanOrEqual([...leaves(before)].length - 1)
      }
      if (isStreaming) expect(errors, at).toEqual([])
      const now = document.querySelectorAll('figure').length
      expect(now, at).toBeGreaterThanOrEqual(shown)
      shown = now
    }
    if (isWrong) {
      expect(errors.length, source).toBeGreaterThan(0)
      continue
    }
    expect(errors, source).toEqual([])
    expect([...last.keys()].sort(), source).toEqual(Object.keys(specs))
    for (const [letter, props] of last) {
      expect(props.loading, source).toBe(false)
      expect(specOf(props), source).toEqual(specs[letter])
    }
  }
  await act(async () => root.unmount())
}, 600_000)

test('what is read is what the parser of OpenUI reads, also from spoiled programs', () => {
  const parser = createParser(library.toJSONSchema(), library.root)
  /** The charts that OpenUI finds, by the letter of their title. */
  const parse = (source: string) => {
    const found: Record<string, unknown> = {}
    const visit = (value: unknown): void => {
      if (typeof value !== 'object' || value === null) return
      const { typeName, props } = value as { typeName?: string; props?: Record<string, unknown> }
      if (typeName?.endsWith('Chart') && props) {
        const { options, ...rest } = props
        found[String(props.title)] = { ...rest, ...(options as object) }
      } else Object.values(value).forEach(visit)
    }
    const { root, meta } = parser.parse(source)
    // A bracket that is not closed takes the next statements with it.
    if (!meta.incomplete && meta.unresolved.length === 0) visit(root)
    return found
  }
  const signs = [...',()[]{}:"\'-+5.e=~*/%!@$#\n', ' 7', ' x', ', ', '-3', 'null', '//', '\\']
  let same = 0
  for (let seed = 1; seed <= count * 40; seed++) {
    // OpenUI leaves out a value that begins on the next line.
    const source = randomProgram(seed, 'right').source.replace(/=[^\S\n]*(?:#.*)?\n\s*/g, '= ')
    const at = (seed * 7907) % source.length
    const cut = seed % 3
    const sign = signs[seed % signs.length]!
    const spoiled = source.slice(0, at) + sign + source.slice(at + cut)
    for (const text of [source, spoiled]) {
      // OpenUI leaves the name of a null out of a list.
      if (/= ?null/.test(text)) continue
      const theirs = parse(text)
      for (const { problem, spec } of readCharts(text)) {
        const { type: _type, ...own } = spec
        const other = theirs[String(spec.title)]
        // OpenUI drops a chart in some spoiled programs, and shows an escape that JSON does not
        // have, or one in a text of several lines, as it is written.
        if (
          problem ||
          !validate(spec).ok ||
          !other ||
          /\\[^"\\/bfnrtu]|\\u(?![\da-f]{4})/.test(text)
        )
          continue
        if (/"[^"\n]*\n[^"]*\\|\\[^"]*\n[^"\n]*"/.test(text) && text === spoiled) continue
        same++
        expect(own, text).toEqual(other)
      }
    }
  }
  expect(same).toBeGreaterThan(count * 10)
}, 600_000)

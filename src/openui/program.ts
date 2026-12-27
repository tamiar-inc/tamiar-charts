import { type ChartCall, createReader, type ProgramChart, type Statement } from './chart-reader.ts'
import { CLOSED, closeOf, codeOf, type Token, tokensOf } from './tokens.ts'

export type Program = {
  /** The program for OpenUI, in which each chart has nothing but its key. */
  text: string
  charts: ReadonlyMap<string, ProgramChart>
}

/** Where a value is over: before a paragraph, or a line that begins with a word or a name. */
const isAfter = ({ raw, breaks, isIndented }: Token) =>
  (breaks > 1 && !/^[,)\]}[{?:=!&|@$]/.test(raw)) ||
  (breaks > 0 && !isIndented && /^[\p{L}_$]/u.test(raw))

function statementsOf(tokens: Token[], isOpen: boolean): Statement[] {
  const starts = tokens.flatMap(({ raw, breaks }, index) =>
    breaks > 0 && /^\$?[A-Za-z_]\w*$/.test(raw) && tokens[index + 1]?.raw === '=' ? [index] : [],
  )
  return starts.map((start, index) => {
    const from = start + 2
    const end = starts[index + 1] ?? tokens.length
    let to = from
    let depth = 0
    let isBroken = false
    for (; to < end; to++) {
      const token = tokens[to]!
      if (to > from && depth === 0 && isAfter(token)) break
      if (/^[[({]$/.test(token.raw)) depth++
      if (/^[\])}]$/.test(token.raw) && depth > 0) depth--
      if (/["']/.test(token.raw) && !CLOSED.test(token.raw)) isBroken = true
    }
    const isEnded = to < tokens.length || !isOpen
    return { name: tokens[start]!.raw, from, to, end, isEnded, isBroken: isBroken || depth > 0 }
  })
}

/** `callOf` knows the components that are charts. */
export function readProgram(
  message: string,
  isStreaming: boolean,
  callOf: (component: string) => ChartCall | undefined,
): Program {
  const { code, isClosed } = codeOf(message, isStreaming)
  const tokens = tokensOf(code)
  const isOpen = isStreaming && !isClosed
  const statements = statementsOf(tokens, isOpen)
  const broken = new Set<Statement>()
  const read = createReader(code, tokens, statements, isStreaming, broken)

  const charts = new Map<string, ProgramChart>()
  const changes: { start: number; end: number; text: string }[] = []
  for (const statement of statements) {
    const { from, end: to } = statement
    const until = { from, to, isEnded: to < tokens.length || !isOpen }
    for (let at = from; at < to; at++) {
      if (tokens[at + 1]?.raw !== '(') continue
      const name = /(?<![\w.@$])[A-Za-z_]\w*$/.exec(tokens[at]!.raw)?.[0]
      const call = name && callOf(name)
      if (!call) continue
      const key = `tamiar-chart-${charts.size}`
      charts.set(key, read(call, at, until, statement))
      const args = [`"${key}"`, ...call.props.slice(1).fill('null')]
      const start = tokens[at]!.end - name.length
      at = closeOf(tokens, at + 1, to) ?? to - 1
      changes.push({ start, end: tokens[at]!.end, text: `${name}(${args.join(', ')})` })
    }
  }
  for (const { from, to } of broken) {
    changes.unshift({ start: tokens[from]!.start, end: tokens[to - 1]!.end, text: 'null' })
  }

  let text = ''
  let done = 0
  for (const change of changes.sort((a, b) => a.start - b.start)) {
    if (change.start < done) continue
    text += code.slice(done, change.start) + change.text
    done = change.end
  }
  // Without a program, OpenUI says what is wrong.
  return { text: code ? text + code.slice(done) : message, charts }
}

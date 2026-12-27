import { group } from 'd3-array'
import {
  type ChartCall,
  createReader,
  DEEPEST,
  type ProgramChart,
  type Range,
  type Statement,
} from './chart-reader.ts'
import { CLOSED, closeOf, codeOf, type Token, tokensOf } from './tokens.ts'

export type Program = {
  /** The program for OpenUI: charts have nothing but their key, and what only they use is null. */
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
    let deepest = 0
    let isTextOpen = false
    for (; to < end; to++) {
      const token = tokens[to]!
      if (to > from && depth === 0 && isAfter(token)) break
      if (/^[[({]$/.test(token.raw)) deepest = Math.max(deepest, ++depth)
      if (/^[\])}]$/.test(token.raw) && depth > 0) depth--
      if (/["']/.test(token.raw) && !CLOSED.test(token.raw)) isTextOpen = true
    }
    const isEnded = to < tokens.length || !isOpen
    const isBroken = deepest > DEEPEST || (isEnded && (isTextOpen || depth > 0))
    return { name: tokens[start]!.raw, from, to, end, isEnded, isBroken }
  })
}

/** Data of charts that OpenUI does not need, as nothing else uses it, or cannot read. */
function dataOf(
  calls: Pick<Range, 'from' | 'to'>[],
  tokens: Token[],
  statements: Statement[],
  named: ReadonlyMap<string, Statement[]>,
) {
  const inCalls = new Set(calls.flatMap(({ from, to }) => tokens.slice(from, to)))

  const outsideOfCalls = ({ from, end }: Statement) =>
    tokens.slice(from, end).filter((token) => !inCalls.has(token))
  /** All statements that these tokens use, also by the names of others. */
  const usedBy = (first: Token[]) => {
    const found = new Set<Statement>()
    const queue = [first]
    for (const part of queue) {
      const words = part.filter(({ raw }) => !/^["']/.test(raw))
      for (const name of words.flatMap(({ raw }) => raw.match(/\$?[A-Za-z_]\w*/g) ?? [])) {
        for (const own of named.get(name) ?? []) {
          if (found.has(own)) continue
          found.add(own)
          queue.push(outsideOfCalls(own))
        }
      }
    }
    return found
  }
  const data = [...usedBy([...inCalls])].filter(
    ({ name, from, to, end }) =>
      // OpenUI starts at the root and tells the host about each $variable; charts are no data.
      !/^(?:root$|\$)/.test(name) &&
      to > from &&
      !tokens.slice(from, end).some((own) => inCalls.has(own)),
  )
  const isData = new Set(data)
  const others = statements.filter((own) => !isData.has(own))
  const needed = usedBy(others.flatMap(outsideOfCalls))
  return data.filter((own) => own.isBroken || !needed.has(own))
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
  const named = group(statements, ({ name }) => name)
  const read = createReader(code, tokens, named, isStreaming)

  const charts = new Map<string, ProgramChart>()
  const calls: Pick<Range, 'from' | 'to'>[] = []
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
      const last = closeOf(tokens, at + 1, to) ?? to - 1
      calls.push({ from: at + 1, to: last + 1 })
      at = last
      changes.push({ start, end: tokens[at]!.end, text: `${name}(${args.join(', ')})` })
    }
  }
  for (const { from, to } of dataOf(calls, tokens, statements, named)) {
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

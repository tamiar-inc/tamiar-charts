import type { Issue } from '../core/issue.ts'

/*
 * Reads OpenUI Lang by a small grammar and writes down what it has read, so that the parser of
 * OpenUI, which skips what it does not know without a word, never sees anything else:
 *
 *   statement  = name '=' value
 *   value      = structure | expression
 *   structure  = '[' values ']' | '{' (key ':' value)* '}' | Component '(' values ')'
 *   expression = operand (operator operand)*, also with '.' name, '[' index ']' and '? :'
 *   operand    = text | number | name | '@' function '(' values ')' | '(' value ')' | '-' operand
 *
 * A statement ends where the next one starts, the code block closes, or the text ends. A value ends
 * at its comma or bracket, or with its statement. Until then an expression is left out.
 */

export type Progress = {
  /** Nothing can change anymore. */
  isComplete: boolean
  /** What is there so far would be drawn wrong, or in another way than in the end. */
  mustWait: boolean
  /** The `$variables` it reads. */
  variables: string[]
  issue: Issue | undefined
}

export type Program = {
  /** What has been read and cannot change. */
  text: string
  /**
   * Of a component and all that its statement uses, e.g. `sales`, or `root.2` when it is written
   * inside of another one; of the whole program without an id.
   */
  progressOf: (id?: string) => Progress
  /** What the value of each `$variable` is made of. */
  state: Record<string, string>
  /** What is wrong with a program that is complete. */
  issues: Issue[]
  /** Statements that nothing uses, so that they are not shown. */
  unused: string[]
}

/** Follows a text that may be cut off; it has no width, so that other components can show it. */
export const CUT = '\u2060'

const types = ['text', 'date', 'number', 'name', 'sign'] as const

type Token = {
  type: (typeof types)[number]
  raw: string
  /** How many line breaks are before it; 2 for more. */
  breaks: number
  isIndented: boolean
}

const TOKEN = new RegExp(
  [
    /(?<space>[\s;\u200b-\u200d\u2060]+|(?:\/\/|#)[^\n]*)/,
    /(?<text>"(?:\\[^]|[^"\\])*(?:"|\\?$)|(?<!\w)'(?:\\[^]|[^'\\])*(?:'|\\?$))/,
    /(?<date>\d{4}-\d{2}(?:-\d{2})?(?:T[\d:.]+Z?)?(?![\w-]))/,
    /(?<number>[$€£]?\.?\d[\w.]*(?:(?<=\d[eE])[+-](?:\d+|$))?(?:%(?=\s*(?:[,\]})\n]|$)))?)/,
    /(?<name>[@$]?[A-Za-z_]\w*)/,
    /(?<sign>[=!<>]=|&&|\|\||[\ud800-\udbff][\udc00-\udfff]|[^])/,
  ]
    .map(({ source }) => source)
    .join('|'),
  'g',
)

function tokensOf(source: string): Token[] {
  const tokens: Token[] = []
  let gap = '\n'
  for (const { 0: raw, groups } of source.matchAll(TOKEN)) {
    const type = types.find((name) => groups![name] !== undefined)
    if (!type) {
      gap += /^[/#]/.test(raw) ? '' : raw
      continue
    }
    tokens.push({
      type,
      raw: raw === '\u2212' ? '-' : raw,
      breaks: Math.min(2, gap.split('\n').length - 1),
      isIndented: /[ \t]$/.test(gap),
    })
    gap = ''
  }
  return tokens
}

const START = /^\s*\$?[A-Za-z_]\w*\s*=(?!=)/
const NUMBER = /^(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const operators = new Set(['+', '-', '*', '/', '%', '==', '!=', '<', '>', '<=', '>=', '&&', '||'])
const constants = new Set(['true', 'false', 'null'])
const closers: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

const hints = {
  number:
    'Write a number in plain digits, without separators or a unit and with a hyphen as minus, e.g. 1200 or -0.4; 12% is 0.12. Put several values in [ ].',
  comma: 'Put a comma between two values, and several values of a statement in [ ].',
  value: 'Write a value there, or null if there is none.',
  bracket: 'Close every bracket, in the opposite order.',
  position: 'Write only the values, in the order of the signature.',
  sign: 'Write texts in "double quotes", and a minus as a hyphen.',
}

/** A character that is written by its code, but not to the end. */
const HALF = /(?<=[^\\](?:\\\\)*)\\(?:u[\da-f]{0,3})?$/i
const isClosed = (raw: string) => /^(["'])(?:\\[^]|(?!\1)[^\\])*\1$/.test(raw)

type Statement = {
  /** What has been read of its value; empty as long as nothing of it is certain. */
  text: string
  /** Other statements it uses, and `$variables`. */
  names: Set<string>
  /** Names that only exist inside of @Each. */
  loopNames: Set<string>
  /** The items of each array: a name, or '' for a value. */
  lists: string[][]
  /** The value is worked out from others, so parts of these give a wrong one. */
  computes: boolean
  /** Calls a tool, whose answer comes after the program. */
  queries: boolean
  /** More of it can come. */
  isOpen: boolean
  /** Which of its components have no end yet, by the ids that the parser gives them. */
  openCalls: Set<string>
  issues: Issue[]
}

/** The text ends here, but the program does not. */
const END = Symbol('end')

type Block = { text: string; isInBlock: boolean; isOver: boolean }

/** The code blocks with statements in them, or all of the text when there are none. */
function blocksOf(source: string): Block[] {
  const outside: string[] = []
  const inside: { lines: string[]; isOver: boolean }[] = []
  let block: (typeof inside)[number] | null = null
  let isInText = false
  for (const line of source.split('\n')) {
    const fence = isInText ? null : /^[ \t]*```[ \t]*([\w.+-]*)[ \t]*(.*)$/.exec(line)
    if (!fence) {
      const lines = block?.lines ?? outside
      lines.push(line)
      const quotes = line.replace(/\\./g, '').split('"').length - 1
      if (isInText || block || START.test(line)) isInText = isInText !== (quotes % 2 === 1)
    } else if (block) {
      block.isOver = true
      block = null
    } else if (!fence[2]!.includes('```')) {
      const code = fence[2]!.startsWith('=') ? fence[1]! + fence[2] : fence[2]!
      block = { lines: START.test(code) ? [code] : [], isOver: false }
      if (fence[1] !== 'openui-js') inside.push(block)
    }
  }
  const programs = inside.filter(({ lines }) => lines.some((line) => START.test(line)))
  if (programs.length === 0) return [{ text: outside.join('\n'), isInBlock: false, isOver: false }]
  return programs.map(({ lines, isOver }) => ({ text: lines.join('\n'), isInBlock: true, isOver }))
}

/** Reads the tokens after `name =`; outside of a code block, other text can follow. */
function readStatement(
  path: string,
  tokens: Token[],
  { isOpen, isInBlock }: { isOpen: boolean; isInBlock: boolean },
): Statement {
  const statement: Statement = {
    text: '',
    names: new Set(),
    loopNames: new Set(),
    lists: [],
    computes: false,
    queries: false,
    isOpen,
    openCalls: new Set(),
    issues: [],
  }
  let at = 0
  let text = ''
  const open: { closer: string; id: string | undefined; list: string[] }[] = []
  let calls = 0
  /** Where text could start that only looks like the rest of an expression, e.g. a list. */
  let proseAt: number | undefined

  const fail: (message: string, fix: string) => never = (message, fix) => {
    // The last token can still turn into another one.
    if (isOpen && at >= tokens.length - 1) throw END
    throw { path, message, fix } satisfies Issue
  }
  const current = (): Token => {
    const token = tokens[at]
    if (token) return token
    if (isOpen) throw END
    if (open.length > 0) return failAtEnd()
    return fail(`${path} has no value after ${tokens[at - 1]?.raw ?? '='}`, hints.value)
  }
  const failAtEnd: () => never = () =>
    fail(
      `${path} has no end: a quote or bracket is not closed, or the answer was cut off`,
      `Write ${path} again, to its end.`,
    )
  const isAt = (raw: string) => tokens[at]?.raw === raw
  const isCall = () => /^[A-Z]/.test(tokens[at]?.raw ?? '') && tokens[at + 1]?.raw === '('
  const isStructure = () => isAt('[') || isAt('{') || isCall()
  /** Whether a line below the value is other text: a paragraph, or a line with words. */
  const isProse = (): boolean => {
    const { raw, breaks, isIndented } = tokens[at]!
    if (isInBlock || open.length > 0 || breaks === 0) return false
    if (/^(?:[,)\]}[{?:=!&|@]|\$(?!\d))/.test(raw)) return false
    if (breaks > 1) return true
    const end = tokens.findIndex((token, index) => index > at && token.breaks > 0)
    const line = tokens.slice(at, end < 0 ? undefined : end)
    return !isIndented && line.some(({ raw }) => /^[A-Za-z_]|[^\0-\x7f]/.test(raw))
  }

  /** What comes after a value that has ended. */
  const failAfter = (): never => {
    const { type, raw } = current()
    const before = tokens[at - 1]!
    if (raw === ':') fail(`${before.raw}: … names an argument`, hints.position)
    if (/^[)\]}]$/.test(raw)) fail(`${raw} closes a bracket that is not open`, hints.bracket)
    const isNumber = before.type === 'number' && (type === 'number' || type === 'sign')
    if (isNumber) {
      if (type === 'sign') at++
      const rest = type === 'number' ? ` ${raw}` : raw + (tokens[at]?.raw ?? '')
      fail(`${before.raw}${rest} is not a number`, hints.number)
    }
    if (type === 'sign' && raw !== ',' && !/^[[({]$/.test(raw)) {
      fail(`${raw} is not part of a value`, hints.sign)
    }
    const place = open.length > 0 ? 'without a comma' : `in ${path}`
    fail(`${raw} follows ${before.raw} ${place}`, hints.comma)
  }

  const structure = (): void => {
    const { raw } = current()
    const isComponent = isCall()
    const isTool = raw === 'Query' || raw === 'Mutation'
    if (isTool) statement.queries = true
    const id = open.length === 0 ? path : `${path}.${calls}`
    const isCounted = isComponent && !isTool && raw !== 'Action'
    if (isCounted && open.length > 0) calls++
    text += isComponent ? `${raw}(` : raw
    at += isComponent ? 2 : 1
    const closer = closers[isComponent ? '(' : raw]!
    items(closer, isCounted ? id : undefined, closer === '}' ? entry : value)
  }

  /** Values with commas between them, up to the closing bracket. */
  const items = (
    closer: string,
    id: string | undefined,
    read: (lead: string, isEnd: () => boolean) => void,
  ): void => {
    const list: string[] = []
    if (closer === ']') statement.lists.push(list)
    open.push({ closer, id, list })
    const isEnd = () => {
      const { raw } = current()
      if (raw !== ',' || closer !== '}') return raw === ',' || raw === closer
      // In an object, 1,200 can be told from two values: the comma comes before a prop.
      at++
      const { type } = current()
      at--
      return type !== 'number'
    }
    for (let lead = ''; !isAt(closer); lead = ', ') {
      current()
      read(lead, isEnd)
      if (isAt(',')) at++
    }
    open.pop()
    text += closer
    at++
  }

  const entry = (lead: string, isEnd: () => boolean): void => {
    const { type, raw } = current()
    if (type !== 'text' && !(type === 'name' && /^\w/.test(raw))) {
      const isNumber = type === 'number'
      fail(`${raw} stands where a prop has to start`, isNumber ? hints.number : hints.sign)
    }
    at++
    if (current().raw !== ':') fail(`${raw} has no value`, hints.value)
    at++
    value(`${lead}${raw}: `, isEnd)
  }

  /** Writes an expression down only when it has ended. */
  const value = (lead: string, isEnd: () => boolean): void => {
    const start = text.length
    const depth = open.length
    const first = at
    const list = open.at(-1)?.list
    text += lead
    if (isStructure()) {
      list?.push('')
      structure()
      if (!isEnd()) failAfter()
      return
    }
    try {
      expression()
      if (!isEnd()) failAfter()
    } catch (stop) {
      text = text.slice(0, start)
      open.length = depth
      const { type, raw } = tokens[first] ?? {}
      if (stop === END && type === 'text' && first === tokens.length - 1) {
        const known = isClosed(raw!) ? raw!.slice(0, -1) : raw!.replace(HALF, '')
        text += lead + known + CUT + raw![0]
      }
      throw stop
    }
    const { type, raw } = tokens[first]!
    const isName = at === first + 1 && type === 'name' && !constants.has(raw)
    list?.push(isName ? raw : '')
    // The parser gives null for a name that is missing, which has a meaning in an object.
    if (isName && lead.endsWith(': ')) statement.lists.push([raw, ''])
  }

  const expression = (): void => {
    const isWhole = isStructure()
    operand()
    for (;;) {
      const token = tokens[at]
      if (!token || (token.breaks > 1 && isProse())) return
      const { raw } = token
      if (raw !== '?' && raw !== '.' && raw !== '[' && !operators.has(raw)) return
      if (isWhole) fail(`${raw} stands after a value that is not one number or text`, hints.comma)
      if (isProse()) proseAt ??= at
      statement.computes = true
      at++
      if (raw === '.') {
        const { type, raw: field } = current()
        if (type !== 'name') fail(`${field} is not the name of a field`, hints.sign)
        text += `.${field}`
        at++
      } else if (raw === '[') {
        text += '['
        only(']')
      } else if (raw === '?') {
        text += ' ? '
        expression()
        if (current().raw !== ':') fail(`${path} has a ? without a :`, 'Write condition ? a : b.')
        text += ' : '
        at++
        expression()
      } else {
        text += ` ${raw} `
        operand()
      }
    }
  }
  /** The one value in the brackets of a group or an index. */
  const only = (closer: string): void => {
    open.push({ closer, id: undefined, list: [] })
    inner('', () => current().raw === closer)
    open.pop()
    text += closer
    at++
  }
  /** A value in an expression, which is written down with all of it. */
  const inner = (lead: string, isEnd: () => boolean): void => {
    text += lead
    expression()
    if (!isEnd()) failAfter()
  }

  const operand = (): void => {
    const { type, raw } = current()
    if (isStructure()) return structure()
    at++
    if (type === 'text') {
      if (!isClosed(raw)) {
        at--
        failAtEnd()
      }
      text += raw
    } else if (type === 'date') text += `"${raw}"`
    else if (type === 'number') {
      const plain = raw
        .replace(/_(?=\d{3})/g, '')
        .replace(/^\./, '0.')
        .replace(/\.$/, '')
      if (!NUMBER.test(plain)) {
        at--
        fail(`${raw} is not a number`, hints.number)
      }
      text += plain
    } else if (type === 'name') name(raw)
    else if (raw === '(') {
      statement.computes = true
      text += '('
      only(')')
    } else if (raw === '-' || raw === '!' || raw === '+') {
      if (raw !== '+') text += raw
      if (tokens[at]?.type !== 'number') statement.computes = true
      operand()
    } else {
      at--
      if (/^[,)\]}:]$/.test(raw)) {
        const before = tokens[at - 1]
        fail(`${before ? `${before.raw} ` : ''}${raw} has no value in it`, hints.value)
      }
      fail(`${raw} is not part of a value`, hints.sign)
    }
  }

  const name = (raw: string): void => {
    text += raw
    if (raw.startsWith('@')) {
      statement.computes = true
      if (current().raw !== '(') fail(`${raw} is not called`, `Write ${raw}( ).`)
      at++
      text += '('
      let place = 0
      items(')', undefined, (lead, isEnd) => {
        const token = tokens[at]
        if (raw === '@Each' && place++ === 1 && token?.type === 'text') {
          statement.loopNames.add(token.raw.slice(1, -1))
        }
        inner(lead, isEnd)
      })
      return
    }
    if (raw.startsWith('$')) statement.computes = true
    if (!constants.has(raw)) statement.names.add(raw)
  }

  const isEnd = () => {
    if (at < tokens.length) return isProse()
    if (isOpen) throw END
    return true
  }
  try {
    value('', isEnd)
  } catch (stop) {
    if (stop === END) {
      for (const { id } of open) if (id) statement.openCalls.add(id)
    } else if (proseAt !== undefined) {
      return readStatement(path, tokens.slice(0, proseAt), { isOpen: false, isInBlock })
    } else {
      statement.issues.push(stop as Issue)
      // The parser shall not take the next statements for a part of this one.
      text += open.reduceRight((all, { closer }) => all + closer, '')
    }
  }
  statement.text = text
  return statement
}

export function readProgram(source: string, isStreaming: boolean): Program {
  const statements = new Map<string, Statement>()
  const repeated: Issue[] = []
  // Half of the end of a code block is nothing yet.
  const given = isStreaming ? source.replace(/\n[ \t]*`{1,2}$/, '\n') : source
  for (const { text, isInBlock, isOver } of blocksOf(given)) {
    const tokens = tokensOf(text)
    // It can still turn into ==, which starts no statement.
    if (isStreaming && !isOver && tokens.at(-1)?.raw === '=') tokens.pop()
    const starts = tokens.flatMap(({ type, raw, breaks }, index) =>
      type === 'name' && breaks > 0 && raw[0] !== '@' && tokens[index + 1]?.raw === '='
        ? [index]
        : [],
    )
    starts.forEach((start, index) => {
      const path = tokens[start]!.raw
      const end = starts[index + 1]
      const isOpen = isStreaming && !isOver && end === undefined
      const own = tokens.slice(start + 2, end)
      const statement = readStatement(path, own, { isOpen, isInBlock })
      if (statements.has(path)) {
        repeated.push({
          path,
          message: `${path} is defined twice`,
          fix: 'Give every statement a name of its own.',
        })
      }
      if (index === 0 && start > 0 && isInBlock) {
        const message = `${tokens[0]!.raw} stands before the first statement`
        statement.issues.push({ path, message, fix: 'Begin with root = …' })
      }
      statements.set(path, statement)
    })
  }

  const isMissing = (name: string, after: string[] = []): boolean => {
    const { text, names } = statements.get(name) ?? {}
    if (text === undefined) return !loopNames.has(name)
    // Another name for something that is missing is missing too.
    const isAlias = names!.has(text) && !after.includes(name)
    return !text || (isAlias && isMissing(text, [...after, name]))
  }
  const loopNames = new Set([...statements.values()].flatMap((own) => [...own.loopNames]))
  if (!isStreaming) {
    for (const [path, { names, issues }] of statements) {
      if (issues.length > 0) continue
      for (const name of names) {
        // Variables can also come from the host or a form.
        if (statements.has(name) || loopNames.has(name) || name.startsWith('$')) continue
        issues.push({
          path,
          message: `${path} uses ${name}, which is not defined`,
          fix: `Add a statement ${name} = …, or use the name of another one.`,
        })
      }
    }
  }

  const reach = (name: string | undefined): Statement[] => {
    if (name === undefined || !statements.has(name)) return [...statements.values()]
    const found = new Set([name])
    for (const own of found) {
      for (const next of statements.get(own)!.names) if (statements.has(next)) found.add(next)
    }
    return [...found].map((own) => statements.get(own)!)
  }
  /** An item that is not there yet would leave its place to the next one. */
  const hasGap = (list: string[]) => {
    const missing = list.findIndex((name) => name !== '' && isMissing(name))
    return missing >= 0 && list.slice(missing + 1).some((name) => name === '' || !isMissing(name))
  }
  /** OpenUI only knows the variables above when it sets one, so they are written in that order. */
  const variables = new Set<string>()
  const placed = new Map<string, 'begun' | 'done'>()
  const place = (name: string) => {
    const statement = statements.get(name)
    if (!statement || placed.get(name) === 'done') return
    if (placed.has(name)) {
      statement.issues.push({
        path: name,
        message: `${name} uses itself`,
        fix: `Give ${name} a value that does not need ${name}.`,
      })
      return
    }
    placed.set(name, 'begun')
    for (const next of statement.names) place(next)
    placed.set(name, 'done')
    if (name.startsWith('$')) variables.add(name)
  }
  for (const name of statements.keys()) place(name)

  const root = statements.has('root') ? new Set(reach('root')) : null
  const issues = [...repeated, ...[...statements.values()].flatMap((own) => own.issues)]
  // What has no end yet can only be the end of the text.
  const isOpen = (name: string) => statements.get(name)!.isOpen
  const names = [...new Set([...variables, ...statements.keys()])]
  const written = [...names.filter((name) => !isOpen(name)), ...names.filter(isOpen)]
    .filter((name) => statements.get(name)!.text)
    .map((name) => `${name} = ${statements.get(name)!.text}`)
  return {
    // Without any statement, OpenUI says what is wrong.
    text: statements.size > 0 ? written.join('\n') : source,
    state: Object.fromEntries(
      [...variables].map((name) => [
        name,
        reach(name)
          .map(({ text }) => text)
          .join('\n'),
      ]),
    ),
    progressOf(id) {
      const name = id?.split('.')[0]
      const used = reach(name)
      const isComplete =
        !isStreaming ||
        used.every(
          ({ isOpen, queries, names }) =>
            !isOpen && !queries && ![...names].some((own) => isMissing(own)),
        )
      const isUnsure =
        used.some(({ computes, queries }) => computes || queries) ||
        // Options stand at the end of a call.
        (!!name && statements.get(name)?.openCalls.has(id!))
      return {
        isComplete,
        mustWait: !isComplete && (!!isUnsure || used.some(({ lists }) => lists.some(hasGap))),
        variables: used.flatMap(({ names }) => [...names].filter((own) => own.startsWith('$'))),
        issue: used.flatMap((own) => own.issues)[0],
      }
    },
    issues: isStreaming ? [] : issues,
    // What a statement with an error uses is not known.
    unused:
      isStreaming || !root || issues.length > 0
        ? []
        : [...statements].flatMap(([name, own]) =>
            root.has(own) || name.startsWith('$') ? [] : [name],
          ),
  }
}

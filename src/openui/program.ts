import type { Issue } from '../core/issue.ts'

/*
 * What the parser of OpenUI Lang does not say about a program: where it is still being written,
 * which names are missing, and what the parser would misread or leave out without a word.
 */

type Statement = {
  /** Other statements it uses, and `$variables`. */
  names: Set<string>
  /** The items of each array: a name, or '' for a value. */
  lists: string[][]
  /** The value is worked out from others, so parts of these give a wrong one. */
  computes: boolean
  /** Calls a tool, whose answer comes after the program. */
  queries: boolean
  /** The end is missing. */
  isOpen: boolean
  /** Which of its components have no end yet, by the ids that the parser gives them. */
  openCalls: Set<string>
  /** Nothing of it is certain yet. */
  isEmpty: boolean
  issues: Issue[]
}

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
  /** The text without a number, name or expression that may be cut off. */
  text: string
  /**
   * Of a component and all that its statement uses, e.g. `sales`, or `root.2` when it is written
   * inside of another one; of the whole program without an id.
   */
  progressOf: (id?: string) => Progress
  /** The statement of each `$variable`. */
  state: Record<string, string>
  /** What is wrong with a program that is complete. */
  issues: Issue[]
  /** Statements that nothing uses, so that they are not shown. */
  unused: string[]
}

/** Follows a string that may be cut off; it has no width, so that other components can show it. */
export const CUT = '\u2060'

/** The start of a statement, also right after the start of a code block. */
const START = /\s*(?:```[ \t]*(?:[\w.+-]+[ \t]+)?)?(\$?[A-Za-z_]\w*)\s*=(?!=)/y
const LINE = /[^\n]*(?:\n|$)/y
const TOKEN = new RegExp(
  [
    /(?<text>"(?:\\[^]|[^"\\])*"?|'(?:\\[^]|[^'\\])*'?)/,
    /(?<space>[\s\u200b-\u200d\u2060]+|(?:\/\/|#)[^\n]*)/,
    /(?<date>\d{4}-\d{2}(?:-\d{2})?(?:T[\d:.]+Z?)?(?![\w-]))/,
    /(?<number>[+\-−–]?[$€£]?\.?\d[\w.]*(?:(?<=\d[eE])[+-](?:\d+|$))?(?:%(?=\s*(?:[,\]})\n]|$)))?)/,
    /(?<name>[@$]?[A-Za-z_]\w*)/,
    /(?<sign>[\ud800-\udbff][\udc00-\udfff]|[^])/,
  ]
    .map(({ source }) => source)
    .join('|'),
  'y',
)
const NUMBER = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/
/** What the parser knows besides values and names, or what does no harm when it is left out. */
const signs = new Set('()[]{},:=!<>&|.?+-*/%;`')
const constants = new Set(['true', 'false', 'null'])
const closers: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

type Frame = {
  /** The bracket it starts with; '' for the statement itself. */
  open: string
  /** What is called with it. */
  callee: string
  /** The id of the component it is. */
  id: string | undefined
  /** The value that the bracket ends cannot go on after it. */
  isWhole: boolean
  /** Where the current item starts in the text that is written, and its tokens so far. */
  start: number
  tokens: number
  /** Which item it is. */
  place: number
  /** Whether an object expects the name of a prop. */
  expectsKey: boolean
  list: string[]
}

export function readProgram(source: string, isStreaming: boolean): Program {
  const statements = new Map<string, Statement>()
  /** Names that only exist inside of @Each. */
  const loopNames = new Set<string>()
  let text = ''
  const state: Record<string, string> = {}
  let at = 0
  const take = (pattern: RegExp) => {
    pattern.lastIndex = at
    const match = pattern.exec(source)
    if (match) at = pattern.lastIndex
    return match
  }

  const readStatement = (path: string): Statement => {
    const statement: Statement = {
      names: new Set(),
      lists: [],
      computes: false,
      queries: false,
      isOpen: false,
      isEmpty: false,
      openCalls: new Set(),
      issues: [],
    }
    let calls = 0
    const report = (message: string, fix: string) => statement.issues.push({ path, message, fix })
    const enter = (open: string, callee: string, isWhole: boolean): Frame => {
      const list: string[] = []
      if (open === '[') statement.lists.push(list)
      const isComponent = /^[A-Za-z_]/.test(callee) && !['Query', 'Mutation'].includes(callee)
      const isStatement = frames.length === 1 && frames[0]!.tokens === 2
      const inner = () => `${path}.${calls++}`
      return {
        open,
        callee,
        id: isComponent ? (isStatement ? path : inner()) : undefined,
        isWhole,
        start: text.length,
        tokens: 0,
        place: 0,
        expectsKey: open === '{',
        list,
      }
    }
    const frames: Frame[] = []
    frames.push(enter('', '', false))
    let last = ''
    /** Whether the last token can be the left side of an operation. */
    let isValue = false
    /** Whether the current item has ended, though no comma says so yet. */
    let isDone = false
    let isCutText = false

    while (at < source.length) {
      const frame = frames.at(-1)!
      if (frames.length === 1 && frame.tokens > 0 && source[at] === '\n') break
      const groups = take(TOKEN)!.groups!
      const token = groups.text ?? groups.date ?? groups.number ?? groups.name ?? groups.sign
      if (token === undefined && frames.length === 1 && frame.tokens === 0) {
        const end = groups.space!.indexOf('\n')
        START.lastIndex = at
        const isOver = at >= source.length || source.startsWith('```', at) || START.test(source)
        if (end >= 0 && isOver) {
          at -= groups.space!.length - end
          break
        }
        // The parser only sees a value on the line of its name.
        text += ' '
        continue
      }
      if (token === undefined) {
        // Only the line break that ends a statement counts.
        const end = frames.length === 1 ? groups.space!.indexOf('\n') : -1
        if (end >= 0) at -= groups.space!.length - end
        text += end >= 0 ? groups.space!.slice(0, end) : groups.space
        continue
      }
      const isLast = isStreaming && at >= source.length
      const isFirst = frame.tokens === 0
      const wasValue = isValue
      const before = last
      last = token
      isDone = false
      isValue = groups.sign === undefined
      // What the last token means is not certain either.
      const compute = () => (statement.computes ||= !isLast)
      const isOperation = wasValue && /^[+-][.\d]/.test(token)
      if (wasValue && !isLast && !isOperation && (isValue || token === '{')) {
        const areNumbers = /^\d+$/.test(before) && /^\d/.test(token)
        report(
          `${token.slice(0, 40)} follows ${before.slice(0, 40)} without a comma`,
          areNumbers
            ? `Write ${before}${token} if it is one number, else put a comma between them.`
            : 'Put a comma between two values.',
        )
      }
      if (!',:)]}'.includes(token)) {
        frame.tokens++
        if (isFirst && frame.open === '[') {
          const isName = !!groups.name && /^[A-Za-z_]/.test(token) && !constants.has(token)
          frame.list.push(isName && !/\s*\(/y.test(source.slice(at, at + 9)) ? token : '')
        }
      }

      if (groups.text !== undefined) {
        const isClosed = token.length > 1 && token.at(-1) === token[0]
        if (frame.callee === '@Each' && frame.place === 1) loopNames.add(token.slice(1, -1))
        if (isClosed) {
          text += token
          isDone = isFirst
          continue
        }
        at = source.length
        if (frame.expectsKey) break
        // Half of the code of a character is none.
        text += token.replace(/\\u[\da-fA-F]{0,3}$/, '') + CUT + token[0]
        isCutText = true
      } else if (groups.date !== undefined) {
        text += `"${token}"`
      } else if (groups.number !== undefined) {
        if (isOperation) compute()
        const plain = isOperation
          ? token
          : token
              .replace(/^\+/, '')
              .replace(/^[−–]/, '-')
              .replace(/_(?=\d{3})/g, '')
              .replace(/^(-?)\./, '$10.')
              .replace(/\.$/, '')
        if (isLast) {
          // It may go on, so nothing can be said about it.
        } else if (frame.expectsKey) {
          report(
            `${token} stands where a prop has to start`,
            'Write numbers without separators, e.g. 1200 instead of 1,200.',
          )
        } else if (!NUMBER.test(isOperation ? plain.slice(1) : plain)) {
          report(
            `${token} is not a number`,
            'Write plain digits without a unit, e.g. 48000 for 48k, and 0.12 for 12%.',
          )
        }
        text += plain
      } else if (groups.name !== undefined) {
        const isCall = /\s*\(/y.test(source.slice(at, at + 9))
        if (/^[@$]/.test(token)) {
          compute()
          if (token.startsWith('$')) statement.names.add(token)
        } else if (token === 'Query' || token === 'Mutation') {
          statement.queries ||= isCall
        } else if (
          !isCall &&
          !wasValue &&
          !frame.expectsKey &&
          before !== '.' &&
          !constants.has(token)
        ) {
          statement.names.add(token)
        }
        text += token
      } else if ('([{'.includes(token)) {
        const callee = token === '(' && wasValue ? before : ''
        const isIndex = token === '[' && wasValue
        if (isIndex || (token === '(' && !/^\w/.test(callee))) compute()
        text += token
        isValue = false
        // The result of a function or of a group can still be part of an operation.
        const isWhole = token === '(' ? /^\w/.test(callee) && frame.tokens === 2 : isFirst
        frames.push(enter(token, callee, isWhole))
      } else if (')]}'.includes(token)) {
        text += token
        isValue = true
        if (frames.length === 1) continue
        if (closers[frame.open] !== token) {
          report(
            `${token} stands where ${closers[frame.open]} has to close ${frame.callee}${frame.open}`,
            'Close brackets in the order in which they were opened.',
          )
        }
        frames.pop()
        isDone = frame.isWhole
      } else if (!signs.has(token)) {
        text += token
        if (!isLast) {
          report(
            `${token} has no meaning outside of a text`,
            'Remove it. Write texts in "double quotes" and numbers as plain digits, e.g. -5.',
          )
        }
      } else {
        text += token
        if (token === ',' || (token === ':' && frame.open === '{')) {
          if (token === ',') frame.place++
          frame.expectsKey = token === ',' && frame.open === '{'
          frame.start = text.length
          frame.tokens = 0
        } else if (token === ':' && frame.callee && !statement.computes) {
          statement.names.delete(before)
          report(
            `${frame.callee}(${before}: …) names an argument`,
            'Write only the values, in the order of the signature.',
          )
        } else if (!';`'.includes(token)) compute()
      }
    }

    const frame = frames.at(-1)!
    const isInside = frames.length > 1 || isCutText
    for (const { id } of frames) if (id) statement.openCalls.add(id)
    statement.isEmpty = frames.length === 1 && frame.tokens === 0
    const isAtEnd = at >= source.length || !source.slice(at).trim()
    if (statement.isEmpty && !(isStreaming && isAtEnd)) {
      report(`${path} has no value`, `Write the value of ${path} right after "${path} =".`)
      return statement
    }
    if (at < source.length || (!isStreaming && !isInside)) return statement
    if (!isCutText && frame.tokens > 0 && !isDone) {
      text = text.slice(0, frame.start)
      statement.isEmpty = frames.length === 1
      statement.isOpen = true
    }
    statement.isOpen ||= isInside || frame.tokens === 0
    if (!isStreaming) {
      report(
        `${path} has no end: a quote or bracket is not closed, or the answer was cut off`,
        `Write ${path} again, to its end.`,
      )
    }
    return statement
  }

  while (at < source.length) {
    const start = take(START)
    if (start) {
      const from = text.length
      const name = start[1]!
      text += start[0]
      statements.set(name, readStatement(name))
      if (name.startsWith('$')) state[name] = text.slice(from)
    } else text += take(LINE)![0]
  }

  const isMissing = (name: string) => statements.get(name)?.isEmpty ?? !loopNames.has(name)
  if (!isStreaming) {
    for (const [path, { names, issues }] of statements) {
      for (const name of names) {
        // Variables can also come from the host or a form.
        if (!isMissing(name) || statements.has(name) || name.startsWith('$')) continue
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
  const root = statements.has('root') ? new Set(reach('root')) : null
  return {
    text,
    state,
    progressOf(id) {
      const name = id?.split('.')[0]
      const used = reach(name)
      const isComplete =
        !isStreaming ||
        used.every(
          ({ isOpen, queries, names }) => !isOpen && !queries && ![...names].some(isMissing),
        )
      const isUnsure =
        used.some(({ computes, queries }) => computes || queries) ||
        // Options stand at the end of a call.
        (!!name && statements.get(name)?.openCalls.has(id!))
      return {
        isComplete,
        mustWait: !isComplete && (!!isUnsure || used.some(({ lists }) => lists.some(hasGap))),
        variables: used.flatMap(({ names }) => [...names].filter((own) => own.startsWith('$'))),
        issue: used.flatMap(({ issues }) => issues)[0],
      }
    },
    issues: isStreaming ? [] : [...statements.values()].flatMap(({ issues }) => issues),
    unused:
      isStreaming || !root
        ? []
        : [...statements].flatMap(([name, own]) =>
            root.has(own) || name.startsWith('$') ? [] : [name],
          ),
  }
}

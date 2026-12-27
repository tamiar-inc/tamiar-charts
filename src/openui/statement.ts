import type { Library } from '@openuidev/react-lang'
import type * as z from 'zod'
import type { Issue } from '../core/issue.ts'
import { calls, functions, rangeOf } from './functions.ts'
import type { Token } from './tokens.ts'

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
 *
 * What can be read in two ways is an error that names both.
 */

/** Follows a text that may be cut off; it has no width, so that other components can show it. */
export const CUT = '\u2060'

const NUMBER = /^(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const comparisons = new Set(['==', '!=', '<', '>', '<=', '>='])
const operators = new Set([...comparisons, '+', '-', '*', '/', '%', '&&', '||'])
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
  percent: 'Write a share as 0.12 instead of 12%, and a remainder with spaces: 12 % 5.',
  compare: 'Write a < b && b < c, and a != b for not equal.',
}

/** Numbers with - or / between them: each thing that they can be, and how to write it. */
function readingsOf(raw: string): [message: string, fix: string] {
  const parts = raw.split(/((?<!\d[eE])-|\/\/?)/).map((part) => part.replace(/^0+(?=\d)/, ''))
  if (!parts.every((part, index) => index % 2 === 1 || NUMBER.test(part))) {
    return [`${raw} is not in quotes`, `Write "${raw}".`]
  }
  const computation = parts.join(' ').replaceAll('//', '/')
  const kind = raw.includes('/') ? 'division' : 'difference'
  return [
    `${raw} can be read in two ways`,
    `Write "${raw}" for a date, a range or another text, or ${computation} for a ${kind}.`,
  ]
}

const isThousands = (text: string) => /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(text)
/** Whether numbers with commas between them can also be one number: 1,200 or 1,5. */
const isOneNumber = (text: string) => isThousands(text) || /^\d+,\d+$/.test(text)
const canBeOneNumber = (text: string) =>
  /^\d+,\d*$/.test(text) || /^[1-9]\d{0,2}(?:,\d{3})+(?:,\d{0,3}|\.\d*)?$/.test(text)
const oneNumber = (text: string) =>
  isThousands(text) ? text.replaceAll(',', '') : text.replace(',', '.')

const escapes: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }
/** What a text says; the parser would show the escapes of one that is no JSON as they are. */
const unescape = (raw: string) =>
  raw.replace(/\\(?:u([\da-fA-F]{4})|([^]))/g, (_, code: string | undefined, sign: string) =>
    code ? String.fromCharCode(Number.parseInt(code, 16)) : (escapes[sign] ?? sign),
  )
const WRONG_ESCAPE = /(?<!\\)(?:\\\\)*(\\(?!u[\da-fA-F]{4})[^"'\\/bfnrt])/

/** A character that is written by its code, but not to the end. */
const HALF = /(?<=[^\\](?:\\\\)*)\\(?:u[\da-fA-F]{0,3})?$/
const isClosed = (raw: string) => /^(["'])(?:\\[^]|(?!\1)[^\\])*\1$/.test(raw)

export type Statement = {
  /** What has been read of its value; empty as long as nothing of it is certain. */
  text: string
  /** Other statements it uses, and `$variables`. */
  names: Set<string>
  /** The names that its @Each give to an item. */
  loopNames: Set<string>
  /** What it uses inside of each call of a component. */
  calls: Map<string, Set<string>>
  /** The items of each array: a name, or '' for a value. */
  lists: string[][]
  /** The value is worked out from others, so parts of these give a wrong one. */
  computes: boolean
  /** Calls a tool, whose answer comes after the program. */
  tool: 'Query' | 'Mutation' | undefined
  /** More of it can come. */
  isOpen: boolean
  /** Which of its components have no end yet, by the ids that the parser gives them. */
  openCalls: Set<string>
  issues: Issue[]
  /** How many of its tokens have been read; the rest is other text. */
  end: number
}

type Bracket = {
  closer: string
  /** Of the component that is called. */
  id?: string | undefined
  list: string[]
  /** Values stand in it with only a comma between them. */
  isList: boolean
  /** How many values are written down, and how many a component needs. */
  given: number
  needed: number
}

const isTool = (raw: string) => raw === 'Query' || raw === 'Mutation'

const signatureOf = ({ props }: Library['components'][string]): string =>
  Object.entries(props.shape)
    .map(([name, schema]) => {
      const { type } = (schema as z.ZodType)._zod.def
      return /^(?:optional|default|prefault)$/.test(type) ? `${name}?` : name
    })
    .join(', ')

/** The text ends here, but the program does not. */
const END = Symbol('end')

/** Reads the tokens after `name =`; outside of a code block, other text can follow. */
export function readStatement(
  path: string,
  tokens: Token[],
  options: { isOpen: boolean; isInBlock: boolean; library: Library | undefined },
): Statement {
  const { isOpen, isInBlock, library } = options
  const statement: Statement = {
    text: '',
    names: new Set(),
    loopNames: new Set(),
    calls: new Map(),
    lists: [],
    computes: false,
    tool: undefined,
    isOpen,
    openCalls: new Set(),
    issues: [],
    end: tokens.length,
  }
  let at = 0
  let text = ''
  const open: Bracket[] = []
  let counted = 0
  let isInExpression = false
  /** The names of items, inside of the template of an @Each. */
  const loops: string[] = []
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

  const failWrongCall = (): void => {
    const { raw } = current()
    if (!isCall()) return
    if (Object.hasOwn(functions, raw)) {
      fail(`${raw}(…) is a function, not a component`, `Write @${raw}(…).`)
    }
    if (!isTool(raw)) return
    const fix = `Give it a statement of its own, without a $: data = ${raw}(…).`
    if (at > 0) fail(`${raw}(…) stands inside of another value`, fix)
    if (path.startsWith('$')) fail(`${path} cannot be a ${raw}`, fix)
  }
  const structure = (): void => {
    const { raw } = current()
    const isComponent = isCall()
    if (isTool(raw)) statement.tool = raw
    // As the parser counts them.
    const isWhole = at === tokens.findIndex((token) => token.raw !== '(')
    const isCounted = isComponent && !isTool(raw) && raw !== 'Action'
    const id = isCounted ? (isWhole ? path : `${path}.${counted++}`) : undefined
    if (id) statement.calls.set(id, new Set())
    text += isComponent ? `${raw}(` : raw
    at += isComponent ? 2 : 1
    const closer = closers[isComponent ? '(' : raw]!
    const component = isComponent ? library?.components[raw] : undefined
    const signature = calls[raw] ?? (component && signatureOf(component))
    const needed = component ? rangeOf(signature!)[0] : 0
    const count = items(closer, id, needed, closer === '}' ? entry(new Set()) : value)
    // Outside of expressions the parser reports it for components.
    if (signature && (!component || isInExpression)) checkCount(raw, signature, count)
  }
  const checkCount = (name: string, signature: string, count: number): void => {
    const [least, most] = rangeOf(signature)
    if (count >= least && count <= most) return
    const range = least === most ? least : count < least ? `at least ${least}` : `at most ${most}`
    const list = most === 1 && count > 1 ? ' Put several values in one list [ ].' : ''
    fail(
      `${name}(…) has ${count} ${count === 1 ? 'argument' : 'arguments'} instead of ${range}`,
      `Write ${name}(${signature}).${list}`,
    )
  }

  /** Values with commas between them, up to the closing bracket; gives how many. */
  const items = (
    closer: string,
    id: string | undefined,
    needed: number,
    read: (lead: string, isEnd: () => boolean, index: number) => void,
  ): number => {
    const list: string[] = []
    if (closer === ']') statement.lists.push(list)
    const unclear = closer === '}' ? undefined : findUnclearCommas(closer)
    open.push({ closer, id, list, isList: closer !== '}', given: 0, needed })
    const isEnd = () => {
      const { raw } = current()
      if (raw !== ',' || closer !== '}') return raw === ',' || raw === closer
      // In an object, 1,200 can be told from two values: the comma comes before a prop.
      at++
      const { type } = current()
      at--
      return type !== 'number'
    }
    let count = 0
    for (; !isAt(closer); count++) {
      current()
      if (at === unclear?.at) {
        const { raw } = unclear
        if (!unclear.isCertain) throw END
        const fix = `Write ${oneNumber(raw)} for one number, or ${raw.replaceAll(',', ', ')} for several.`
        fail(`${raw} can be read in two ways`, fix)
      }
      read(count > 0 ? ', ' : '', isEnd, count)
      if (isAt(',')) at++
    }
    open.pop()
    text += closer
    at++
    return count
  }

  /**
   * In a list with spaces after its commas, those without one can be inside of a number. Nobody
   * knows before the list has ended, or has such a space.
   */
  const findUnclearCommas = (
    closer: string,
  ): { at: number; raw: string; isCertain: boolean } | undefined => {
    let depth = 0
    let hasSpace = false
    /** Numbers with nothing but commas between them. */
    let run = { at, raw: '' }
    const runs = [run]
    let index = at
    for (; index < tokens.length; index++) {
      const { type, raw, isGlued } = tokens[index]!
      if (depth === 0 && raw === closer) break
      if (/^[[({]$/.test(raw)) depth++
      if (/^[\])}]$/.test(raw)) depth--
      const isNext = index > at && tokens[index - 1]!.raw === ',' && depth === 0
      if (isNext && !isGlued) hasSpace = true
      if (isNext && (!isGlued || type !== 'number')) runs.push((run = { at: index, raw: '' }))
      const isSign = raw === '-' && index === run.at
      if (!isSign) run.raw += depth > 0 || !/^(?:number|sign)$/.test(type) ? '?' : raw
    }
    const isClosed = index < tokens.length || !isOpen
    if (isClosed && !hasSpace) return undefined
    const last = runs.at(-1)
    for (const { at, raw } of runs) {
      const canGrow = !isClosed && raw === last!.raw
      const numbers = raw.replace(/,$/, '')
      if (canGrow ? canBeOneNumber(raw) : isOneNumber(numbers)) {
        return { at, raw: numbers, isCertain: hasSpace && !canGrow }
      }
    }
    return undefined
  }

  const entry =
    (keys: Set<string>) =>
    (lead: string, isEnd: () => boolean): void => {
      const { type, raw } = current()
      if (type !== 'text' && !(type === 'name' && /^\w/.test(raw))) {
        const isNumber = type === 'number'
        fail(`${raw} stands where a prop has to start`, isNumber ? hints.number : hints.sign)
      }
      const key = type === 'text' ? readText() : raw
      if (type !== 'text') at++
      if (current().raw !== ':') fail(`${raw} has no value`, hints.value)
      if (keys.has(key)) fail(`${raw} stands twice in one { }`, 'Give each prop once.')
      keys.add(key)
      at++
      // The parser takes true: and null: for values.
      const isName = type === 'name' && !constants.has(raw)
      value(`${lead}${isName ? raw : JSON.stringify(key)}: `, isEnd)
    }

  const readText = (): string => {
    const { raw } = current()
    if (!isClosed(raw)) failAtEnd()
    const [, wrong] = WRONG_ESCAPE.exec(raw) ?? []
    if (wrong) {
      const fix = `Write \\${wrong} for a backslash, or ${wrong.slice(1)} without one.`
      fail(`${wrong} in a text can be read in two ways`, fix)
    }
    at++
    return unescape(raw.slice(1, -1))
  }

  /** Writes an expression down only when it has ended. */
  const value = (lead: string, isEnd: () => boolean): void => {
    const start = text.length
    const depth = open.length
    const first = at
    const bracket = open.at(-1)
    if (isStructure()) failWrongCall()
    text += lead
    if (isStructure()) {
      bracket?.list.push('')
      if (bracket) bracket.given++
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
        text += lead + JSON.stringify(unescape(known.slice(1)) + CUT)
      }
      throw stop
    }
    const { type, raw } = tokens[first]!
    const isName = at === first + 1 && type === 'name' && !constants.has(raw)
    bracket?.list.push(isName ? raw : '')
    if (bracket) bracket.given++
    if (isName && bracket?.closer === ']') text = `${text.slice(0, start)}${lead}\0${raw}\0`
    // The parser gives null for a name that is missing, which has a meaning in an object.
    if (isName && lead.endsWith(': ')) statement.lists.push([raw, ''])
  }

  const expression = (): void => {
    const isWhole = isStructure()
    /** Another comparison would compare true or false. */
    let isCompared = isAt('!')
    operand()
    for (;;) {
      const token = tokens[at]
      if (!token || (token.breaks > 1 && isProse())) return
      const { raw } = token
      if (raw !== '?' && raw !== '.' && raw !== '[' && !operators.has(raw)) return
      if (isWhole) fail(`${raw} stands after a value that is not one number or text`, hints.comma)
      if (isProse()) proseAt ??= at
      failUnclear()
      if (comparisons.has(raw)) {
        if (isCompared) fail(`${raw} compares what is true or false already`, hints.compare)
        isCompared = true
      } else if (/^(?:&&|\|\||\?)$/.test(raw)) isCompared = tokens[at + 1]?.raw === '!'
      statement.computes = true
      at++
      if (raw === '.') {
        const { type, raw: field } = current()
        if (type !== 'name' || !/^\w/.test(field) || constants.has(field)) {
          fail(`${field} is not the name of a field`, 'Use the name of a field, e.g. rows.value.')
        }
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
  /** An operator that could also be something else, by the spaces around it. */
  const failUnclear = (): void => {
    const { raw, isGlued } = tokens[at]!
    const next = tokens[at + 1]
    if (!next) return
    if (raw === '%' && isGlued && (!next.isGlued || /^[-+,)\]}]$/.test(next.raw))) {
      fail(`${tokens[at - 1]!.raw}% can be read in two ways`, hints.percent)
    }
    if (isGlued || !open.at(-1)?.isList) return
    const isSign = /^[+-]$/.test(raw) && next.isGlued && /^[\w."'$@({[]/.test(next.raw)
    if (!isSign && raw !== '[') return
    const start = raw + next.raw
    fail(
      `${tokens[at - 1]!.raw} ${start} can be read in two ways`,
      isSign
        ? `Put a comma before ${start} for two values, or a space after ${raw} to compute.`
        : 'Put a comma before [ for two values, or no space for an item of a list.',
    )
  }
  /** The one value in the brackets of a group or an index. */
  const only = (closer: string): void => {
    open.push({ closer, list: [], isList: false, given: 0, needed: 0 })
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
    if (isStructure()) {
      const isOutside = isInExpression
      isInExpression = true
      failWrongCall()
      structure()
      isInExpression = isOutside
      return
    }
    if (type === 'text') {
      text += JSON.stringify(readText())
      return
    }
    if (type === 'unclear') fail(...readingsOf(raw))
    at++
    if (type === 'number') {
      const plain = raw
        .replace(/_(?=\d{3}(?!\d))/g, '')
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
    if (raw.startsWith('@')) return call(raw)
    if (isAt('(') && tokens[at]!.breaks === 0) {
      const known = Object.keys(functions).find((own) => own.toLowerCase() === raw.toLowerCase())
      const fix = known ? `Write @${known}(…).` : 'Use a component or function that is listed.'
      fail(`${raw}(…) is neither a component nor a function`, fix)
    }
    text += raw
    if (raw.startsWith('$')) statement.computes = true
    if (constants.has(raw) || loops.includes(raw)) return
    statement.names.add(raw)
    for (const { id } of open) if (id) statement.calls.get(id)!.add(raw)
  }

  const call = (raw: string): void => {
    const own = raw.slice(1)
    statement.computes = true
    text += raw
    if (current().raw !== '(') fail(`${raw} is not called`, `Write ${raw}( ).`)
    if (own === 'Query' || own === 'Mutation') fail(`${raw} is not a function`, `Write ${own}(…).`)
    if (path.startsWith('$') && !Object.hasOwn(functions, own)) {
      fail(`${path} cannot use ${raw}`, 'Use it where the value is needed, not in a $variable.')
    }
    at++
    text += '('
    const depth = loops.length
    const count = items(')', undefined, 0, (lead, isEnd, index) => {
      if (own !== 'Each' || index !== 1) return inner(lead, isEnd)
      text += `${lead}${JSON.stringify(loopName())}`
      if (!isEnd()) failLoopName()
    })
    loops.length = depth
    if (Object.hasOwn(functions, own)) checkCount(raw, functions[own]!, count)
  }

  /** The name that an @Each gives to an item; the parser takes it with and without quotes. */
  const loopName = (): string => {
    const { type, raw } = current()
    const name = type === 'text' ? readText() : raw
    if (type !== 'text') at++
    if (!/^[A-Za-z_]\w*$/.test(name) || constants.has(name)) failLoopName()
    if (loops.includes(name)) {
      fail(`${name} is already an item of the @Each around it`, 'Give each @Each another name.')
    }
    loops.push(name)
    statement.loopNames.add(name)
    return name
  }
  const failLoopName = (): never =>
    fail(
      `${tokens[at - 1]!.raw} is not a name for the items of @Each`,
      'Give it one, e.g. "row", and use it in the template: @Each(rows, "row", row.value).',
    )

  const isEnd = () => {
    if (at < tokens.length) return isProse()
    if (isOpen) throw END
    return true
  }
  try {
    value('', isEnd)
    statement.end = at
  } catch (stop) {
    if (stop === END) {
      for (const { id } of open) if (id) statement.openCalls.add(id)
    } else if (proseAt !== undefined) {
      return readStatement(path, tokens.slice(0, proseAt), { ...options, isOpen: false })
    } else {
      statement.issues.push(stop as Issue)
      // The parser shall not take the next statements for a part of this one, nor leave out the
      // chart that says what is wrong.
      for (const { closer, given, needed } of open.toReversed()) {
        const missing = Array.from({ length: needed - given }, () => 'null').join(', ')
        text += (given > 0 && missing ? ', ' : '') + missing + closer
      }
    }
  }
  statement.text = text
  return statement
}

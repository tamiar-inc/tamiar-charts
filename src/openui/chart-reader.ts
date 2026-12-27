import type { Issue } from '../core/issue.ts'
import { show } from '../core/read.ts'
import { growing } from '../core/trim-partial-spec.ts'
import { CLOSED, closeOf, type Token } from './tokens.ts'

/*
 * Reads the charts of a program in OpenUI Lang. They take finished data only:
 *
 *   value = text | number | true | false | null | '[' value, … ']' | '{' key: value, … '}'
 *         | the name of a statement with such a value
 *
 * An item ends at its comma or bracket, a statement where the next one starts or the text ends.
 * What has not ended is left out, and everything else that a chart uses is an error. The rest of
 * the program is for OpenUI alone.
 */

/** How a chart is called. */
export type ChartCall = {
  type: string
  name: string
  /** The props that are arguments of their own, before the object with options. */
  props: string[]
  signature: string
}

export type ProgramChart = {
  call: ChartCall
  /** The statement it stands in. */
  statement: string
  spec: Record<string, unknown>
  isComplete: boolean
  /** What is there so far could look different in the end. */
  mustWait: boolean
  /** It could not be read. */
  problem: Issue | undefined
}

/** Tokens of a value, from one up to another. */
export type Range = { from: number; to: number; isEnded: boolean }
export type Statement = Range & {
  name: string
  /** OpenUI would take the next statements for its rest, or give up on the whole program. */
  isBroken: boolean
  /** Where the next one starts; other text can stand before it. */
  end: number
}

const NAME = /^[A-Za-z_]\w*$/
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const constants = new Map<string, unknown>([
  ['true', true],
  ['false', false],
  ['null', null],
])
const closers: Record<string, string> = { '[': ']', '{': '}' }

const escapes: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }
const ESCAPE = /\\(?:u([\da-fA-F]{4})|([^]))/g
const WRONG_ESCAPE = /(?<!\\)(?:\\\\)*\\(?!u[\da-fA-F]{4})[^"'\\/bfnrt]/
/** An escape at the end of a text that is cut off. */
const HALF_ESCAPE = /(?<=(?:^|[^\\])(?:\\\\)*)\\(?:u[\da-fA-F]{0,3})?$/
const textOf = (raw: string) =>
  raw
    .slice(1, CLOSED.test(raw) ? -1 : undefined)
    .replace(HALF_ESCAPE, '')
    .replace(ESCAPE, (_, code: string | undefined, sign: string) =>
      code ? String.fromCharCode(Number.parseInt(code, 16)) : (escapes[sign] ?? sign),
    )

/** More levels of values than any chart has, also when each has a name. */
export const DEEPEST = 20

/** Characters that all charts of a program may read again by names, as a short one can mean millions. */
const MOST_REPEATED = 1_000_000

/** How to write what is not a finished value. */
function adviceFor(raw: string): string {
  if (/^\w+\s*:/.test(raw)) return 'Write only the values, in the order of the signature.'
  if (/^["'].*\\/s.test(raw)) return String.raw`Write \\ for a backslash in a text.`
  if (/^\d+(?:[-/]\w+)+(?::[\w:.]+)?$/.test(raw)) {
    return `Write "${raw}" for a date, a range or another text, or the result as one number.`
  }
  if (/^[^\p{L}_@"'([{]*\d/u.test(raw)) {
    return 'Write the result as one number in plain digits, with a hyphen as minus: 48200, -5, or 0.12 for 12%.'
  }
  return 'Write the result itself, without functions, operators, fields, a Query or $variables, texts in "double quotes", and a comma between two values.'
}

/** Numbers with commas between them that can also be one: 1,200 or 1,5. */
const ONE_NUMBER = /^-?(?:\d+,\d+|[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?)$/
/** The same for the start of a list. */
const START_OF_ONE = /^-?(?:\d+,\d*,?|[1-9]\d{0,2}(?:,\d{3})+(?:,\d{0,3}|\.\d*,?)?)$/

export function createReader(
  code: string,
  tokens: Token[],
  statements: ReadonlyMap<string, Statement[]>,
  isStreaming: boolean,
): (call: ChartCall, at: number, until: Range, statement: Statement) => ProgramChart {
  /** How often something was left out because it has not ended. */
  let missing = 0
  let depth = 0
  const known = new Set<Statement>()
  let repeated = 0

  const rawOf = ({ from, to }: Pick<Range, 'from' | 'to'>) =>
    code.slice(tokens[from]!.start, tokens[to - 1]!.end)

  const fail: (path: string, message: string, fix: string) => never = (path, message, fix) => {
    throw { path, message, fix } satisfies Issue
  }
  /** The names lead from the chart to the statement that is read. */
  const refuse = (range: Pick<Range, 'from' | 'to'>, path: string, names: string[]): never => {
    const raw = rawOf(range)
    const shown = raw.length > 40 ? `${raw.slice(0, 40)}…` : raw
    const place = names.length > 0 ? ` in ${names.at(-1)}` : ''
    return fail(
      path,
      `${shown}${place} is not a finished value`,
      `Charts take finished values only. ${adviceFor(raw)}`,
    )
  }
  const failAtEnd = (path: string, what: string) =>
    fail(
      path,
      `${what} has no end: a quote or bracket is not closed, or the answer was cut off`,
      `Write ${what} again, to its end.`,
    )

  const propOf = (path: string) => path.split(/[.[]/)[0]!

  const failMixed = (path: string, what: string) =>
    fail(path, `${what} mixes its brackets`, 'Close every bracket with its own kind.')

  /** What stands between the commas. */
  const itemsOf = ({ from, to, isEnded }: Range, path: string, names: string[]): Range[] => {
    const items: Range[] = []
    let depth = 0
    let start = from
    for (let at = from; at < to; at++) {
      const { raw } = tokens[at]!
      if (/^[[({]$/.test(raw)) depth++
      if (/^[\])}]$/.test(raw)) depth--
      if (raw !== ',' || depth > 0) continue
      if (at === start) {
        fail(path, `${path || 'A chart'} has a comma without a value`, 'Write null for no value.')
      }
      items.push({ from: start, to: at, isEnded: true })
      start = at + 1
    }
    if (start < to) items.push({ from: start, to, isEnded })
    return withoutUnclear(items, { from, to, isEnded }, path, names)
  }

  /**
   * In a list with spaces after its commas, 1,200 is one number or two. Until the list has ended
   * or has such a space, nobody knows, so it is left out.
   */
  const withoutUnclear = (
    items: Range[],
    { to, isEnded }: Range,
    path: string,
    names: string[],
  ): Range[] => {
    const isGlued = ({ from }: Range) => tokens[from]!.isGlued
    const isSpaced = !items.slice(1).every(isGlued)
    if (isEnded && !isSpaced) return items
    const isNumber = (item: Range) =>
      item.to === item.from + 1 && /^-?(?:\d[\d.eE+-]*)?$/.test(tokens[item.from]!.raw)
    let start = 0
    for (let index = 1; index <= items.length; index++) {
      const next = items[index]
      if (next && isGlued(next) && isNumber(next) && isNumber(items[index - 1]!)) continue
      const canGrow = !next && !isEnded
      const run = { from: items[start]!.from, to: canGrow ? to : items[index - 1]!.to }
      const raw = rawOf(run)
      if ((canGrow ? START_OF_ONE : ONE_NUMBER).test(raw)) {
        if (!canGrow && isSpaced) refuse(run, path && `${path}[${start}]`, names)
        missing++
        return items.slice(0, start)
      }
      start = index
    }
    return items
  }

  /** What has ended of a value; undefined when it is nothing yet. */
  const read = (range: Range, path: string, names: string[], key = ''): unknown => {
    if (depth === DEEPEST) {
      const prop = propOf(path)
      fail(prop, `${prop} is nested too deeply`, 'Use only the brackets that its type has.')
    }
    depth++
    const value = readValue(range, path, names, key)
    depth--
    return value
  }

  const readValue = (range: Range, path: string, names: string[], key: string): unknown => {
    const { from, to, isEnded } = range
    if (!isEnded) missing++
    const raw = tokens[from]?.raw ?? ''
    if (from >= to) {
      return isEnded ? fail(path, `${path} has no value`, 'Write null for no value.') : undefined
    }
    if (raw === '[' || raw === '{') {
      const close = closeOf(tokens, from, to)
      if (close === undefined && isEnded) failAtEnd(path, names.at(-1) ?? path)
      if (close === undefined || close === to - 1) {
        if (close !== undefined && tokens[close]!.raw !== closers[raw]) {
          failMixed(path, rawOf(range))
        }
        const inner = { from: from + 1, to: close ?? to, isEnded: close !== undefined }
        const items = itemsOf(inner, path, names)
        return raw === '[' ? readList(items, path, names) : readObject(items, path, names)
      }
    } else if (to === from + 1) {
      if (/^["']/.test(raw)) {
        if (!isEnded) return growing.has(key) ? textOf(raw) : undefined
        if (!CLOSED.test(raw)) failAtEnd(path, names.at(-1) ?? path)
        if (!WRONG_ESCAPE.test(raw)) return textOf(raw)
      }
      if (!isEnded) return undefined
      if (NUMBER.test(raw) && Number.isFinite(Number(raw))) return Number(raw)
      if (constants.has(raw)) return constants.get(raw)
      if (NAME.test(raw)) return readNamed(raw, path, names, key)
    }
    return isEnded ? refuse(range, path, names) : undefined
  }

  const readList = (items: Range[], path: string, names: string[]): unknown[] => {
    const list: unknown[] = []
    for (const [index, item] of items.entries()) {
      const value = read(item, `${path}[${index}]`, names)
      // The next one would stand in its place.
      if (value === undefined) break
      list.push(value)
    }
    return list
  }

  const readObject = (items: Range[], path: string, names: string[]): Record<string, unknown> => {
    const entries = new Map<string, unknown>()
    for (const item of items) {
      const { raw } = tokens[item.from]!
      const isNamed = tokens[item.from + 1]?.raw === ':' && item.to > item.from + 1
      if (!isNamed && !item.isEnded) {
        missing++
        break
      }
      if (!isNamed || !(NAME.test(raw) || CLOSED.test(raw))) refuse(item, path, names)
      const key = CLOSED.test(raw) ? textOf(raw) : raw
      const own = `${path}.${key}`
      if (entries.has(key)) fail(own, `${own} is given twice`, 'Give each prop once.')
      const value = { ...item, from: item.from + 2 }
      // Here a digit after a comma belongs to the same number, e.g. 1,200.
      const next = tokens[item.to]?.raw === ',' ? tokens[item.to + 1] : null
      const isCut = next === undefined || /^\d/.test(next?.raw ?? '')
      if (isCut && /^-?\d/.test(tokens[value.from]?.raw ?? '')) {
        if (item.to + 2 < tokens.length) refuse({ ...value, to: item.to + 2 }, own, names)
        value.isEnded = false
      }
      entries.set(key, read(value, own, names, key))
    }
    return Object.fromEntries([...entries].filter(([, value]) => value !== undefined))
  }

  const readNamed = (name: string, path: string, names: string[], key: string): unknown => {
    const [statement, other] = statements.get(name) ?? []
    if (!statement && isStreaming) {
      missing++
      return undefined
    }
    if (!statement) {
      return fail(
        path,
        `${name} is not defined`,
        `Add a statement ${name} = … with finished values, or write a text in "double quotes".`,
      )
    }
    if (other) fail(path, `${name} is defined twice`, 'Give every statement a name of its own.')
    if (names.includes(name)) fail(path, `${name} uses itself`, `Write the values of ${name}.`)
    if (known.has(statement) && statement.to > statement.from) {
      repeated += rawOf(statement).length
      if (repeated > MOST_REPEATED) {
        fail(
          propOf(path),
          `${name} and other names are used so often that they stand for too much data`,
          'Use the names of long statements fewer times, and no lists of names that stand for lists.',
        )
      }
    }
    known.add(statement)
    return read(statement, path, [...names, name], key)
  }

  /** Gives the arguments their names, with the options in `options`. */
  const readArguments = (
    { name, props }: ChartCall,
    items: Range[],
    given: Record<string, unknown>,
  ): { isUnsure: boolean } => {
    if (items.length > props.length + 1) {
      fail(
        '',
        `${name}(…) has ${items.length} arguments instead of ${props.length + 1} at most`,
        'Put all options in one object at the end.',
      )
    }
    let isUnsure = false
    for (const [index, item] of items.entries()) {
      const prop = props[index] ?? 'options'
      const before = missing
      const value = read(item, prop, [], prop)
      if (value !== undefined) given[prop] = value
      // They change how the data looks.
      if (missing > before && (prop === 'format' || prop === 'options')) isUnsure = true
    }
    const { options } = given
    if (options == null) return { isUnsure }
    if (typeof options !== 'object' || Array.isArray(options)) {
      const fix = 'Give one object after the data, or nothing. A comma in a number makes two of it.'
      return fail('options', `options is ${show(options)}`, fix)
    }
    const twice = props.find((prop) => Object.hasOwn(options, prop))
    if (twice) fail(`options.${twice}`, `${twice} is not an option`, `Give ${twice} before them.`)
    return { isUnsure }
  }

  /** Reads the call at a token; it ends before `until` does. */
  return (call, at, until, statement) => {
    missing = 0
    depth = 0
    const given: Record<string, unknown> = {}
    const chart = {
      call,
      statement: statement.name,
      isComplete: false,
      mustWait: false,
      problem: undefined,
    }
    const close = closeOf(tokens, at + 1, until.to)
    try {
      if (close === undefined && until.isEnded) failAtEnd('', `${call.name}(…)`)
      if (close !== undefined && tokens[close]!.raw !== ')') failMixed('', `${call.name}(…)`)
      const inner = { from: at + 2, to: close ?? until.to, isEnded: close !== undefined }
      const { isUnsure } = readArguments(call, itemsOf(inner, '', []), given)
      const isAlone = at === statement.from && statement.isEnded
      if (isAlone && close !== undefined && close < statement.to - 1) {
        const rest = rawOf({ from: close + 1, to: statement.to })
        const fix =
          'End the statement there. Options go inside of the brackets, in one object at the end.'
        fail('', `${rest} stands after ${call.name}(…)`, fix)
      }
      const { options, ...props } = given
      return {
        ...chart,
        spec: { type: call.type, ...props, ...(options as object | null) },
        isComplete: close !== undefined && missing === 0,
        mustWait: close === undefined || isUnsure,
      }
    } catch (error) {
      // Only `fail` throws something else.
      if (error instanceof Error) throw error
      return { ...chart, spec: { type: call.type, title: given.title }, problem: error as Issue }
    }
  }
}

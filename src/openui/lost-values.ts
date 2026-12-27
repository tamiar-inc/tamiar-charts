import { createStreamingParser, type ParseResult } from '@openuidev/react-lang'
import { show } from '../core/read.ts'
import type { Issue } from '../core/issue.ts'

/*
 * The evaluator of OpenUI gives 0, null or an empty list for what it cannot compute. This computes
 * what the literal data of a program gives, in the same way, but stops where a value is lost.
 */

type Node = NonNullable<ParseResult['queryStatements'][number]['toolAST']>
type Scope = ReadonlyMap<string, unknown>

/** What only the page knows, such as the data of a tool. */
const UNKNOWN = Symbol('unknown')

type Loss = Pick<Issue, 'message' | 'fix'>
const lose: (message: string, fix: string) => never = (message, fix) => {
  throw { message, fix } satisfies Loss
}

const PROBE = 'tamiar_probe_'

/** By statement. They come in the order in which they need each other. */
export function findLostValues(statements: { name: string; text: string }[]): Map<string, Loss> {
  const isTool = (text: string) => /^(?:Query|Mutation)\(/.test(text)
  // The parser gives the arguments of a Query as expressions, with what they refer to in them.
  const source = statements.flatMap(({ name, text }, index) => [
    `${name} = ${text}`,
    ...(isTool(text) ? [] : [`${PROBE}${index} = Query(${name.startsWith('$') ? text : name})`]),
  ])
  const result = createStreamingParser({}).set(source.join('\n'), true)
  const nodes = new Map(
    [...result.queryStatements, ...result.mutationStatements].map((tool) => [
      tool.statementId,
      Object.values(tool).filter(
        (value): value is Node => !!value && typeof value === 'object' && 'k' in value,
      ),
    ]),
  )
  const { compute, forget } = computer(result.stateDeclarations)
  const losses = new Map<string, Loss>()
  statements.forEach(({ name }, index) => {
    for (const node of nodes.get(name) ?? nodes.get(PROBE + index) ?? []) {
      try {
        compute(node)
      } catch (loss) {
        // Reported once, not again for all that use it.
        losses.set(name, loss as Loss)
        forget(node)
      }
    }
  })
  return losses
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const compares = new Set(['<', '>', '<=', '>='])

/** A number as OpenUI reads it, if it is one. */
function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return Number(value)
  if (typeof value !== 'string' || !value.trim()) return undefined
  const number = Number(value)
  return Number.isNaN(number) ? undefined : number
}

const has = (item: unknown, field: string) =>
  item === UNKNOWN || (typeof item === 'object' && item !== null && Object.hasOwn(item, field))

function read(item: unknown, path: string): unknown {
  let value = item
  for (const field of path.split('.')) {
    if (value === UNKNOWN) return UNKNOWN
    if (!has(value, field)) return undefined
    value = (value as Record<string, unknown>)[field]
  }
  return value
}

const fieldsOf = (items: unknown[]) => {
  const fields = [...new Set(items.filter(isObject).flatMap((item) => Object.keys(item)))]
  return fields.length > 0
    ? `Use one of the fields that are there: ${fields.join(', ')}.`
    : 'Take a field only from { } or from a list of them.'
}

const fixes = {
  number: 'Compute only with numbers. Write null, or a condition ? :, where there is none.',
  compare: 'Only == and != can compare texts.',
  list: 'Give it a list [ ].',
  empty: 'Give it a list that has values, or write null.',
}

/** Null, or a text that is no number, counts as 0. */
function numberOf(value: unknown): number | typeof UNKNOWN {
  if (value === UNKNOWN) return UNKNOWN
  return toNumber(value) ?? lose(`${show(value)} would count as 0 in a computation`, fixes.number)
}

function comparable(value: unknown): number | typeof UNKNOWN {
  if (value === UNKNOWN) return UNKNOWN
  if (value === null || value === undefined) return 0
  const reason = `${show(value)} would count as 0 when it is compared by size`
  return toNumber(value) ?? lose(reason, fixes.compare)
}

/** Gives nothing if one of them is not known. */
function withAll<Value, Result>(
  values: (Value | typeof UNKNOWN)[],
  compute: (values: Value[]) => Result,
): Result | typeof UNKNOWN {
  return values.includes(UNKNOWN) ? UNKNOWN : compute(values as Value[])
}

function calculate(operator: string, left: unknown, right: unknown): unknown {
  if (operator === '+' && (typeof left === 'string' || typeof right === 'string')) {
    const pair = [left, right]
    const isNumber = pair.map((value) => value !== UNKNOWN && toNumber(value) !== undefined)
    if (typeof left !== typeof right && isNumber[0] && isNumber[1]) {
      lose(
        `${show(left)} + ${show(right)} would join them to a text`,
        `Write ${Number(left)} + ${Number(right)} without quotes for the sum.`,
      )
    }
    const object = pair.find((value) => typeof value === 'object' && value !== null)
    if (object) lose(`${show(object)} cannot be a part of a text`, 'Add one of its values.')
    return withAll(pair, ([a, b]) => String(a ?? '') + String(b ?? ''))
  }
  // Text of a tool would make a text of it.
  if (operator === '+' && (left === UNKNOWN || right === UNKNOWN)) return UNKNOWN
  if (operator === '==' || operator === '!=') {
    // oxlint-disable-next-line eqeqeq
    return withAll([left, right], ([a, b]) => (a == b) === (operator === '=='))
  }
  if (compares.has(operator)) {
    return withAll([comparable(left), comparable(right)], ([a, b]) => compare(operator, a!, b!))
  }
  const divisor = numberOf(right)
  if (divisor === 0 && (operator === '/' || operator === '%')) {
    lose('A division by 0 would give 0', 'Write null instead, or a condition ? :.')
  }
  return withAll([numberOf(left), divisor], ([a, b]) => {
    if (operator === '+') return a! + b!
    if (operator === '-') return a! - b!
    if (operator === '*') return a! * b!
    return operator === '/' ? a! / b! : a! % b!
  })
}

function compare(operator: string, a: number, b: number): boolean {
  if (operator === '<') return a < b
  if (operator === '>') return a > b
  return operator === '<=' ? a <= b : a >= b
}

function computer(state: Record<string, unknown>) {
  const known = new Map<Node, unknown>()

  const compute = (node: Node, scope?: Scope): unknown => {
    if (scope) return computeNode(node, scope)
    if (!known.has(node)) known.set(node, computeNode(node))
    return known.get(node)
  }

  const computeNode = (node: Node, scope?: Scope): unknown => {
    switch (node.k) {
      case 'Str':
      case 'Num':
      case 'Bool':
        return node.v
      case 'Null':
        return null
      case 'Ref':
        return scope?.has(node.n) ? scope.get(node.n) : UNKNOWN
      case 'StateRef': {
        // A simple value can change before it is used.
        const value = state[node.n]
        return typeof value === 'object' && value !== null ? value : UNKNOWN
      }
      case 'Arr':
        return node.els.map((item) => compute(item, scope))
      case 'Obj':
        return Object.fromEntries(node.entries.map(([key, item]) => [key, compute(item, scope)]))
      case 'Member':
        return fieldOf(compute(node.obj, scope), node.field)
      case 'Index':
        return itemOf(compute(node.obj, scope), compute(node.index, scope))
      case 'UnaryOp': {
        const value = compute(node.operand, scope)
        if (node.op === '!') return withAll([value], ([a]) => !a)
        return withAll([numberOf(value)], ([a]) => -a!)
      }
      case 'BinOp': {
        const left = compute(node.left, scope)
        const isDone = node.op === '&&' ? !left : node.op === '||' && !!left
        if (left !== UNKNOWN && isDone) return left
        const right = compute(node.right, scope)
        if (node.op !== '&&' && node.op !== '||') return calculate(node.op, left, right)
        return left === UNKNOWN ? UNKNOWN : right
      }
      case 'Ternary': {
        const condition = compute(node.cond, scope)
        if (condition !== UNKNOWN) return compute(condition ? node.then : node.else, scope)
        compute(node.then, scope)
        compute(node.else, scope)
        return UNKNOWN
      }
      case 'Comp':
        return call(node, scope)
      default:
        return UNKNOWN
    }
  }

  const call = (node: Extract<Node, { k: 'Comp' }>, scope?: Scope): unknown => {
    if (node.name === 'Each') return each(node.args, scope)
    checkStep(node)
    const args = node.args.map((arg) => compute(arg, scope))
    return Object.hasOwn(builtins, node.name)
      ? builtins[node.name]!(args, `@${node.name}`)
      : UNKNOWN
  }

  const each = ([array, varName, template]: Node[], scope?: Scope): unknown => {
    const list = listOf(compute(array!, scope), '@Each')
    const name = varName!.k === 'Str' ? varName!.v : ''
    const items = list === UNKNOWN ? [UNKNOWN] : list
    const results = items.map((item) => compute(template!, new Map(scope).set(name, item)))
    return list === UNKNOWN ? UNKNOWN : results
  }

  return { compute, forget: (node: Node) => known.set(node, UNKNOWN) }
}

/** The steps of an action take names, and OpenUI leaves out a step that gets something else. */
function checkStep({ name, args }: Extract<Node, { k: 'Comp' }>): void {
  const isStep = ({ k, ...own }: Node) =>
    k === 'Comp' && 'name' in own && /^(?:Run|ToAssistant|OpenUrl|Set|Reset)$/.test(own.name)
  if (name === 'Action' && isStep(args[0]!)) {
    lose('Action(…) has a step that is not in a list', 'Write Action([ … ]).')
  }
  if (name === 'Run' && !/^(?:RuntimeRef|Ph)$/.test(args[0]!.k)) {
    lose('@Run(…) does not get a Query or Mutation', 'Write the name of its statement.')
  }
  const targets = name === 'Set' ? args.slice(0, 1) : name === 'Reset' ? args : []
  if (targets.some(({ k }) => k !== 'StateRef')) {
    lose(
      `@${name}(…) does not get a $variable`,
      `Write @${name}($name${name === 'Set' ? ', value' : ''}).`,
    )
  }
}

function fieldOf(value: unknown, field: string): unknown {
  if (value === UNKNOWN) return UNKNOWN
  if (field === 'length' && (Array.isArray(value) || typeof value === 'string')) return value.length
  const items = Array.isArray(value) ? value : [value]
  if (items.length > 0 && !items.some((item) => has(item, field))) {
    lose(`There is no field ${field} in ${show(value)}`, fieldsOf(items))
  }
  const values = items.map((item) => read(item, field) ?? null)
  return Array.isArray(value) ? values : values[0]
}

function itemOf(value: unknown, index: unknown): unknown {
  if (value === UNKNOWN || index === UNKNOWN) return UNKNOWN
  if (isObject(value)) return fieldOf(value, String(index))
  const length = Array.isArray(value) || typeof value === 'string' ? value.length : 0
  const place = typeof index === 'boolean' ? undefined : toNumber(index)
  if (place === undefined || !Number.isInteger(place) || place < 0 || place >= length) {
    const range = length > 0 ? `Its items are [0] to [${length - 1}].` : 'It has no items.'
    lose(
      `There is no item [${show(index)}] in ${show(value)}`,
      `${range} Write .name for a field of every item, and @Last( ) for the last one.`,
    )
  }
  return (value as unknown[])[place!]
}

const listOf = (value: unknown, caller: string): unknown[] | typeof UNKNOWN => {
  if (value === UNKNOWN || Array.isArray(value)) return value
  return lose(`${caller} gets ${show(value)} instead of a list`, fixes.list)
}

/** Of a list that has numbers; null is a gap, not 0. */
const reduce =
  (reducer: (numbers: number[]) => number) =>
  ([value]: unknown[], caller: string) => {
    const list = listOf(value, caller)
    if (list === UNKNOWN) return UNKNOWN
    if (list.length === 0) lose(`${caller} of an empty list would be 0`, fixes.empty)
    if (list.includes(null)) {
      lose(
        `${caller} would count null as 0`,
        `Leave null out: ${caller}(@Filter(values, "", "!=", null)).`,
      )
    }
    return withAll(list.map(numberOf), reducer)
  }

const roundWith =
  (round: (number: number, digits: number) => number) =>
  ([value, digits = 0]: unknown[]): unknown => {
    const places = numberOf(digits ?? 0)
    const apply = (item: unknown): unknown =>
      Array.isArray(item)
        ? item.map(apply)
        : withAll([numberOf(item), places], ([a, b]) => round(a!, b!))
    return apply(value)
  }

const pick =
  (place: 0 | -1) =>
  ([value]: unknown[], caller: string) => {
    const list = listOf(value, caller)
    if (list === UNKNOWN) return UNKNOWN
    return list.length > 0 ? list.at(place) : lose(`${caller} gets an empty list`, fixes.empty)
  }

/** The value of a field in every item; an empty field stands for the item itself. */
function column(list: unknown[], field: unknown): unknown[] {
  const path = String(field ?? '')
  if (!path) return list
  const values = list.map((item) => read(item, path))
  if (list.length > 0 && values.every((value) => value === undefined)) {
    lose(`There is no field ${path} in ${show(list)}`, fieldsOf(list))
  }
  return values
}

const builtins: Record<string, (args: unknown[], caller: string) => unknown> = {
  Count: ([value], caller) => {
    const list = listOf(value, caller)
    return list === UNKNOWN ? UNKNOWN : list.length
  },
  First: pick(0),
  Last: pick(-1),
  Sum: ([value], caller) => {
    const list = listOf(value, caller)
    if (list === UNKNOWN) return UNKNOWN
    const values = list.filter((item) => item !== null)
    if (list.length > 0 && values.length === 0) {
      lose(`${caller} of nothing but null would be 0`, fixes.empty)
    }
    return withAll(values.map(numberOf), (numbers) => numbers.reduce((a, b) => a + b, 0))
  },
  Avg: reduce((numbers) => numbers.reduce((a, b) => a + b, 0) / numbers.length),
  Min: reduce((numbers) => numbers.reduce((a, b) => Math.min(a, b))),
  Max: reduce((numbers) => numbers.reduce((a, b) => Math.max(a, b))),
  Round: roundWith((number, digits) => Math.round(number * 10 ** digits) / 10 ** digits),
  Abs: roundWith(Math.abs),
  Floor: roundWith(Math.floor),
  Ceil: roundWith(Math.ceil),
  Sort: ([value, field, direction = 'asc'], caller) => {
    if (direction !== UNKNOWN && ![null, 'asc', 'desc'].includes(direction as string | null)) {
      lose(`${show(direction)} is not a direction of @Sort`, 'Use "asc" or "desc".')
    }
    const list = listOf(value, caller)
    if (list === UNKNOWN || field === UNKNOWN || direction === UNKNOWN) return UNKNOWN
    const keys = column(list, field)
    if (keys.includes(UNKNOWN)) return UNKNOWN
    const numbers = keys.map((key) => (typeof key === 'boolean' ? undefined : toNumber(key)))
    const order = list.map((_, index) => index)
    order.sort((a, b) => {
      const [x, y] = [numbers[a], numbers[b]]
      const difference =
        x !== undefined && y !== undefined
          ? x - y
          : String(keys[a] ?? '').localeCompare(String(keys[b] ?? ''))
      return direction === 'desc' ? -difference : difference
    })
    return order.map((index) => list[index])
  },
  Filter: ([value, field, operator, wanted], caller) => {
    if (operator === UNKNOWN) return UNKNOWN
    const name = String(operator)
    if (!['==', '!=', 'contains'].includes(name) && !compares.has(name)) {
      lose(
        `${show(operator)} is not an operator of @Filter`,
        'Use "==", "!=", ">", "<", ">=", "<=" or "contains".',
      )
    }
    if (compares.has(name)) comparable(wanted)
    const list = listOf(value, caller)
    if (list === UNKNOWN || field === UNKNOWN) return UNKNOWN
    const matches = column(list, field).map((item) => {
      if (name === 'contains') {
        return withAll([item, wanted], ([a, b]) => String(a ?? '').includes(String(b ?? '')))
      }
      const isMatch = calculate(name, item, wanted)
      if (isMatch === true && compares.has(name) && (item ?? null) === null) {
        lose(`${caller} would count null as 0`, 'Take null out with another @Filter before.')
      }
      return isMatch
    })
    return withAll(matches, () => list.filter((_, index) => matches[index]))
  },
}

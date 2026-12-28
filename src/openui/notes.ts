import { sum } from 'd3-array'
import * as z from 'zod'
import { chartRules } from '../schema/guide.ts'
import type { ChartType } from '../schema/specs.ts'
import { nameOf, shapeOf } from './arrange.ts'

const calls = [
  'Title and format come first, then the data, then one object with only the options you need.',
  'Give longer data statements of their own, after the chart.',
  'Charts take finished values: write results, not @functions, operators, fields, a Query or $variables.',
  'Write numbers in plain digits: 48200, -5, 0.12 for 12%.',
]

const example = (name: string) => `Example:
revenue = ${name}("Revenue", "currency:USD", months, plans, {description: "Without refunds", incomplete: 1})
months = ["2026-01", "2026-02", "2026-03"]
plans = [{name: "Pro", values: [31000, 32500, 12400]}, {name: "Team", values: [null, 9200, 4100]}]`

/** What the signatures in a prompt cannot say: rules, and the descriptions in the schemas. */
export function notesFor(types: readonly ChartType[]): string[] {
  /** By place and description, the types that have it. */
  const found = new Map<string, Map<string, ChartType[]>>()
  const owners = new Map<string, Set<ChartType>>()
  const described = new Set<string>()
  const collect = (type: ChartType, schema: unknown, path: string): void => {
    if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
      collect(type, schema.unwrap(), path)
    } else if (schema instanceof z.ZodArray) collect(type, schema.element, path)
    else if (schema instanceof z.ZodObject) collectProps(type, schema.shape, `${path}.`)
  }
  const collectProps = (type: ChartType, shape: Record<string, z.ZodType>, parent = '') => {
    for (const [key, schema] of Object.entries(shape)) {
      if (key === 'height') continue
      const path = parent + key
      const text = descriptionOf(schema)
      owners.set(path, (owners.get(path) ?? new Set()).add(type))
      const texts = found.get(path) ?? new Map<string, ChartType[]>()
      if (text && texts.has(text)) texts.get(text)!.push(type)
      else if (text && !described.has(text)) found.set(path, texts.set(text, [type]))
      if (text) described.add(text)
      collect(type, schema, path)
    }
  }
  for (const type of types) collectProps(type, shapeOf(type))

  const notes = [...found].flatMap(([path, texts]) => {
    const all = [...texts].sort(([, a], [, b]) => b.length - a.length)
    // If every type has a text, the most common one goes without types, before the exceptions.
    const isRule = sum(all, ([, own]) => own.length) === owners.get(path)!.size
    return all.map(([text, own], index) => {
      const where = isRule && index === 0 ? '' : ` (${own.map(nameOf).join(', ')})`
      return `${path}${where}: ${text}`
    })
  })
  const series = types.find((type) => ['line', 'area', 'bar'].includes(type))
  return [
    ...(series ? [example(nameOf(series)), ''] : []),
    ...[...calls, ...chartRules, ...notes].map((note) => `- ${note}`),
  ]
}

const descriptionOf = (schema: z.ZodType): string | undefined =>
  schema.description ??
  (schema instanceof z.ZodOptional ? descriptionOf(schema.unwrap() as z.ZodType) : undefined)

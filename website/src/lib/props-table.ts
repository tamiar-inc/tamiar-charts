// Build time only.
import { markdownTable } from 'fumadocs-core/mdx-plugins/stringifier'
import { type ChartType, jsonSchema } from '../../../src/schema/index.ts'

/** The parts of JSON Schema that the schemas of the charts use. */
interface JsonSchema {
  type?: string | string[]
  description?: string
  enum?: string[]
  pattern?: string
  anyOf?: JsonSchema[]
  items?: JsonSchema
  properties?: Record<string, JsonSchema>
  additionalProperties?: JsonSchema | false
  required?: string[]
}

/** The props of a type as a Markdown table, required ones first, with those of nested objects. */
export function propsTable(type: ChartType): string {
  const { properties, ...schema } = jsonSchema(type) as JsonSchema
  const { type: _, ...props } = properties!
  return markdownTable([
    ['Prop', 'Type', 'Meaning'],
    ...rowsOf({ ...schema, properties: props }).map((row) =>
      row.map((cell) => cell.replaceAll('|', '\\|')),
    ),
  ])
}

function rowsOf({ properties = {}, required = [] }: JsonSchema, path = ''): string[][] {
  const isOptional = (name: string) => !required.includes(name)
  return Object.entries(properties)
    .toSorted(([a], [b]) => Number(isOptional(a)) - Number(isOptional(b)))
    .flatMap(([name, schema]) => [
      [
        `\`${path}${name}${isOptional(name) ? '?' : ''}\``,
        `\`${typeOf(schema)}\``,
        schema.description ?? '',
      ],
      ...(schema.items?.properties ? rowsOf(schema.items, `${path}${name}[].`) : []),
    ])
}

function typeOf(schema: JsonSchema): string {
  if (schema.anyOf) return [...new Set(schema.anyOf.map(typeOf))].join(' | ')
  if (schema.enum) return schema.enum.map((value) => `'${value}'`).join(' | ')
  if (schema.pattern?.startsWith('^currency:')) return "'currency:…'"
  if (schema.items) {
    const item = typeOf(schema.items)
    return item.includes(' | ') && !item.endsWith('[]') ? `(${item})[]` : `${item}[]`
  }
  if (schema.additionalProperties) return `Record<string, ${typeOf(schema.additionalProperties)}>`
  return [schema.type ?? []].flat().join(' | ').replace('integer', 'number')
}

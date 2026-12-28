import * as z from 'zod'
import { tagSchemaId } from '@openuidev/react-lang'
import { type ChartType, namedSchemas, specSchemas } from '../schema/specs.ts'

export type Shape = Record<string, z.ZodType>

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** E.g. RetentionCurveChart, as the React component. */
export const nameOf = (type: ChartType): string =>
  `${type.split('-').map(capitalize).join('')}Chart`

export const shapeOf = (type: ChartType): Shape => {
  const { type: _, ...shape } = specSchemas[type].shape
  return shape
}

const inner = (schema: z.ZodType): z.ZodType =>
  schema instanceof z.ZodOptional ? (schema.unwrap() as z.ZodType) : schema

/** The props that are arguments of their own; all others are in one object after them. */
export const positionalProps = (type: ChartType): string[] => {
  const shape = shapeOf(type)
  const needed = Object.keys(shape).filter((key) => !(shape[key] instanceof z.ZodOptional))
  return ['title', ...('format' in shape ? ['format'] : []), ...needed]
}

/** How a call looks, e.g. LineChart(title, format, x, series, options?). */
export const callOf = (type: ChartType): string =>
  `${nameOf(type)}(${[...positionalProps(type), 'options?'].join(', ')})`

/** The same for schemas that differ only in what they say. */
const structureOf = (schema: z.ZodType): string =>
  JSON.stringify(z.toJSONSchema(schema), (key, value) =>
    key === 'description' ? undefined : value,
  )

/**
 * The props of each type in the order of a short positional call. Schemas have the names that a
 * prompt shows, so that each is explained once.
 */
export function arrangeTypes(types: readonly ChartType[]): Record<string, Shape> {
  const named = new Map<string, string>()
  for (const [name, schema] of Object.entries(namedSchemas)) {
    tagSchemaId(schema, name)
    named.set(structureOf(schema), name)
  }
  const taken = new Set(named.values())
  const wrapped = new Map<string, z.ZodType>()

  /** Null is no error for the parser of OpenUI: charts get their values from the program. */
  const argument = (schema: z.ZodType, key: string, type: ChartType): z.ZodType => {
    const structure = structureOf(schema)
    const known = wrapped.get(structure)
    if (known) return known
    const argument = schema.catch(null)
    const own = capitalize(key)
    const name = named.get(structure) ?? (taken.has(own) ? nameOf(type).replace('Chart', own) : own)
    taken.add(name)
    tagSchemaId(argument, name)
    wrapped.set(structure, argument)
    return argument
  }

  return Object.fromEntries(
    types.map((type) => {
      const shape = shapeOf(type)
      const args = positionalProps(type)
      // How high a chart is belongs to the page around it.
      const options = Object.entries(shape).filter(
        ([key]) => !args.includes(key) && key !== 'height',
      )
      const arranged: Shape = {}
      for (const key of args) {
        const schema = inner(shape[key]!)
        if (key === 'title') arranged[key] = schema.nullable()
        else if (schema instanceof z.ZodNullable) arranged[key] = schema
        else arranged[key] = argument(schema, key, type)
      }
      arranged.options = z.strictObject(Object.fromEntries(options)).optional()
      return [type, arranged]
    }),
  )
}

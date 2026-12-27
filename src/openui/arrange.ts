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

/** The type of a component; undefined for those of the host. */
export const typeOf = (name: string): ChartType | undefined =>
  (Object.keys(specSchemas) as ChartType[]).find((type) => nameOf(type) === name)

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

/**
 * The props of each type in the order of a short positional call. Schemas have the names that a
 * prompt shows, so that each is explained once.
 */
export function arrangeTypes(types: readonly ChartType[]): Record<string, Shape> {
  for (const [name, schema] of Object.entries(namedSchemas)) tagSchemaId(schema, name)
  const taken = new Set(Object.keys(namedSchemas))
  const wrapped = new Map<string, z.ZodType>()

  /**
   * An argument that is missing is null instead of an error, so that a chart is there as soon as
   * its call is. The union keeps the parser from dropping what is wrong without a word: charts
   * check it themselves.
   */
  const argument = (schema: z.ZodType, key: string, type: ChartType): z.ZodType => {
    const shape = JSON.stringify(z.toJSONSchema(schema), (key, value) =>
      key === 'description' ? undefined : value,
    )
    const known = wrapped.get(shape)
    if (known) return known
    const argument = z.union([schema]).catch(null)
    const own = capitalize(key)
    const name = taken.has(own) && key !== 'format' ? nameOf(type).replace('Chart', own) : own
    taken.add(name)
    tagSchemaId(argument, name)
    wrapped.set(shape, argument)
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
      arranged.options = z.union([z.strictObject(Object.fromEntries(options))]).optional()
      return [type, arranged]
    }),
  )
}

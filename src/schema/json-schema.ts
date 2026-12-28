import * as z from 'zod'
import { chartSchema, type ChartType, specSchemas } from './specs.ts'

/** JSON Schema of one type, or of every type, e.g. for a tool definition. */
export function jsonSchema(type?: ChartType): Record<string, unknown> {
  return z.toJSONSchema(type ? specSchemas[type] : chartSchema, {
    override: ({ jsonSchema }) => shorten(jsonSchema),
  })
}

/** Leaves out what says nothing to a model. */
function shorten(schema: z.core.JSONSchema.BaseSchema): void {
  if (schema.maximum === Number.MAX_SAFE_INTEGER) delete schema.maximum
  // Names are always strings.
  delete schema.propertyNames
}

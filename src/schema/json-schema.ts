import * as z from 'zod'
import { chartSchema, type ChartType, specSchemas } from './specs.ts'

/** JSON Schema of one type, or of every type, e.g. for a tool definition. */
export function jsonSchema(type?: ChartType): Record<string, unknown> {
  return z.toJSONSchema(type ? specSchemas[type] : chartSchema)
}

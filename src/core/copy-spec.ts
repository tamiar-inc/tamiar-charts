import { SPEC_DEPTH } from './is-same.ts'

/**
 * A copy, for frameworks whose data can change in place: they see every read, and a chart takes the
 * same array for the same data. What is no plain data stays the same object.
 */
export function copySpec<Value>(value: Value, depth?: number): Value
export function copySpec(value: unknown, depth = SPEC_DEPTH): unknown {
  if (typeof value !== 'object' || value === null || depth === 0) return value
  if (Array.isArray(value)) return value.map((item) => copySpec(item, depth - 1))
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, copySpec(item, depth - 1)]),
  )
}

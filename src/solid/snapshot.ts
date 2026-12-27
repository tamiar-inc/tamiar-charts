import { $PROXY, deep } from 'solid-js'
import { SPEC_DEPTH } from '../core/is-same.ts'

/**
 * What is in stores as plain data, so that data that was changed in place is other data for the
 * chart. What did not change, or is in no store, stays the same object.
 */
export function snapshot<Value>(value: Value, depth?: number): Value
export function snapshot(value: unknown, depth = SPEC_DEPTH): unknown {
  if (typeof value !== 'object' || value === null || depth === 0) return value
  if ($PROXY in value) return deep(value)
  const inner = (item: unknown) => snapshot(item, depth - 1)
  if (Array.isArray(value)) {
    const copy = value.map(inner)
    return copy.some((item, index) => item !== value[index]) ? copy : value
  }
  const entries = Object.entries(value)
  const copy = entries.map(([key, item]) => [key, inner(item)] as const)
  return copy.some(([, item], index) => item !== entries[index]![1])
    ? Object.fromEntries(copy)
    : value
}

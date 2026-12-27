import { isProxy } from 'vue'
import { SPEC_DEPTH } from '../core/is-same.ts'

/**
 * A copy of what is reactive, so that data that was changed in place is other data for the chart.
 * What is not reactive stays the same object.
 */
export function snapshot<Value>(value: Value, depth?: number): Value
export function snapshot(value: unknown, depth = SPEC_DEPTH): unknown {
  if (typeof value !== 'object' || value === null || depth === 0) return value
  const inner = (item: unknown) => snapshot(item, depth - 1)
  if (Array.isArray(value)) {
    const copy = value.map(inner)
    return isProxy(value) || copy.some((item, index) => !Object.is(item, value[index]))
      ? copy
      : value
  }
  const entries = Object.entries(value)
  const copy = entries.map(([key, item]) => [key, inner(item)] as const)
  return isProxy(value) || copy.some(([, item], index) => !Object.is(item, entries[index]![1]))
    ? Object.fromEntries(copy)
    : value
}

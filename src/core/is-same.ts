/** Props to series, to one of them, to its points, to one, to its x. Deeper is not a spec. */
export const SPEC_DEPTH = 5

/** Whether two specs say the same. */
export function isSame(a: unknown, b: unknown, depth = SPEC_DEPTH): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || depth === 0) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const [from, to] = [a, b] as Record<string, unknown>[]
  const keys = Object.keys(from!)
  return (
    keys.length === Object.keys(to!).length &&
    keys.every((key) => Object.hasOwn(to!, key) && isSame(from![key], to![key], depth - 1))
  )
}

import 'bun:test'

declare module 'bun:test' {
  /** Take any value, as what is read here is often wider than what is expected. */
  interface Matchers<T> {
    toBe(expected: unknown): void
    toEqual(expected: unknown): void
    toContain(expected: unknown): void
    toContainEqual(expected: unknown): void
  }
}

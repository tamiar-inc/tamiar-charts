import { isSame } from '../core/is-same.ts'

const areSame = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

/** Computes again only when an argument is another one. */
export function memo<Arguments extends unknown[], Result>(
  compute: (...args: Arguments) => Result,
): (...args: Arguments) => Result {
  let last: { args: Arguments; result: Result } | null = null
  return (...args) => {
    if (!last || !areSame(last.args, args)) last = { args, result: compute(...args) }
    return last.result
  }
}

/** The same value as before for as long as it says the same, so that nothing is done twice. */
export function createUnchanged<Value>(): (value: Value) => Value {
  let kept: Value
  return (value) => (isSame(kept, value) ? kept : (kept = value))
}

export type Effect = {
  /** Starts again, after the cleanup, only when a dependency is another one. */
  run: (dependencies: unknown[], start: () => (() => void) | void) => void
  stop: () => void
}

export function createEffect(): Effect {
  let last: unknown[] | null = null
  let cleanup: (() => void) | void
  const end = () => {
    const before = cleanup
    cleanup = undefined
    before?.()
  }
  return {
    run(dependencies, start) {
      if (last && areSame(last, dependencies)) return
      last = dependencies
      end()
      // Whoever hears of the end may have run it again.
      if (last === dependencies) cleanup = start()
    },
    stop() {
      last = null
      end()
    },
  }
}

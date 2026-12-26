import { useState } from 'react'
import { isSame } from '../core/is-same.ts'
import type { Props } from '../core/read.ts'

const hostProps = new Set(['loading', 'error', 'locale', 'actions', 'className', 'onSelect'])

/** The same value as before for as long as it says the same, so that nothing is done twice. */
export function useUnchanged<Value>(value: Value): Value {
  const [kept, keep] = useState(value)
  if (isSame(kept, value)) return kept
  keep(value)
  return value
}

/** The part of the props that is the spec. */
export const useSpec = (props: object): Props =>
  useUnchanged(Object.fromEntries(Object.entries(props).filter(([key]) => !hostProps.has(key))))

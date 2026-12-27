import { useState } from 'react'
import { isSame } from '../core/is-same.ts'

/** The same value as before for as long as it says the same, so that nothing is done twice. */
export function useUnchanged<Value>(value: Value): Value {
  const [kept, keep] = useState(value)
  if (isSame(kept, value)) return kept
  keep(value)
  return value
}

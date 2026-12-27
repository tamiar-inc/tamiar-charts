import { extent } from 'd3-array'
import type { Formatter } from './format.ts'
import type { Style } from './marks.ts'

/** Values as shades of one color, or of two around 0. */
export type Shades = {
  of: (value: number) => Style
  /** Steps from the lowest to the highest value, for the legend. */
  steps: Style[]
  low: string
  high: string
}

/** The palest still differs from no data, and text stays readable on the strongest. */
const PALE = 0.1
const STRONG = 0.75
/** Values this close together, far from 0, would all look the same. */
const FLAT = 1 / 3
const STEPS = 5

export function createShades(values: number[], format: Formatter): Shades {
  const [low = 0, high = 0] = extent(values)
  const size = Math.max(Math.abs(low), Math.abs(high))
  const isFlat = low * high > 0 && high - low < FLAT * size
  // The values that are palest and strongest.
  const near = isFlat && high > low ? Math.min(Math.abs(low), Math.abs(high)) : 0
  const of = (value: number): Style => {
    const share = size > near ? (Math.abs(value) - near) / (size - near) : 0
    return {
      fill: value < 0 ? 'var(--tc-c2)' : 'var(--tc-c1)',
      opacity: PALE + (STRONG - PALE) * Math.min(1, Math.max(0, share)),
    }
  }
  const from = isFlat ? low : Math.min(0, low)
  const to = isFlat ? high : Math.max(0, high)
  const count = from < 0 && to > 0 ? STEPS + 2 : STEPS
  return {
    of,
    steps: Array.from({ length: count }, (_, index) =>
      of(from + ((to - from) * index) / (count - 1)),
    ),
    low: format.short(from),
    high: format.short(to),
  }
}

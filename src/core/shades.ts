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
const PALE = 0.25
const STRONG = 0.8
/** Values this close together, far from 0, would all look the same. */
const FLAT = 1 / 3

const POSITIVE = 'var(--tc-c1)'
const NEGATIVE = 'var(--tc-c2)'
const ZERO = 'var(--tc-c-other)'

export function createShades(values: number[], format: Formatter): Shades {
  const [low = 0, high = 0] = extent(values)
  const size = Math.max(Math.abs(low), Math.abs(high))
  const isFlat = low * high > 0 && high - low < FLAT * size
  // The values that are palest and strongest.
  const near = isFlat && high > low ? Math.min(Math.abs(low), Math.abs(high)) : 0
  const of = (value: number): Style => {
    const share = size > near ? (Math.abs(value) - near) / (size - near) : 0
    const isNeutral = value === 0 && low < 0
    return {
      fill: isNeutral ? ZERO : value < 0 ? NEGATIVE : POSITIVE,
      opacity: PALE + (STRONG - PALE) * Math.min(1, Math.max(0, share)),
    }
  }
  const from = isFlat ? low : Math.min(0, low)
  const to = isFlat ? high : Math.max(0, high)
  const between = (start: number, end: number, shares: number[]) =>
    shares.map((share) => start + (end - start) * share)
  const steps =
    from < 0 && to > 0
      ? [...between(from, 0, [0, 1 / 3, 2 / 3]), 0, ...between(0, to, [1 / 3, 2 / 3, 1])]
      : between(from, to, [0, 1 / 4, 1 / 2, 3 / 4, 1])
  return { of, steps: steps.map(of), low: format.short(from), high: format.short(to) }
}

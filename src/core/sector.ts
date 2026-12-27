import { sum } from 'd3-array'

/** A part of a pie or ring, by its angles clockwise from the top. */
export type Sector = { start: number; end: number }

const FULL = 2 * Math.PI

/** Sectors as large as their values, one after the other. */
export function divideCircle(values: number[]): Sector[] {
  const total = sum(values)
  const angle = total > 0 ? FULL / total : 0
  let end = 0
  return values.map((value) => {
    const start = end
    end += value * angle
    return { start, end }
  })
}

/** From the center of the circle, right and down. */
export const pointAt = (radius: number, angle: number): [x: number, y: number] => [
  radius * Math.sin(angle),
  -radius * Math.cos(angle),
]

const round = (value: number) => Math.round(value * 1000) / 1000

const place = (radius: number, angle: number) => pointAt(radius, angle).map(round).join(' ')

function arcPath(radius: number, from: number, to: number): string {
  const isLarge = Math.abs(to - from) > Math.PI
  // For SVG, an arc that ends where it starts is nothing, and not a whole circle.
  const isClosed = place(radius, from) === place(radius, to)
  const ends = !isClosed ? [to] : isLarge ? [(from + to) / 2, to] : []
  const flags = `0 ${isLarge ? 1 : 0} ${to > from ? 1 : 0}`
  const size = round(radius)
  return ends.map((angle) => `A${size} ${size} ${flags} ${place(radius, angle)}`).join('')
}

/** An SVG path around the center of the circle, between two radii. */
export function sectorPath({ start, end }: Sector, inner: number, outer: number): string {
  // Sums of angles are a little off.
  const isFull = end - start > FULL - 1e-12
  const edge = `M${place(outer, start)}${arcPath(outer, start, end)}`
  if (inner === 0) return `${edge}${isFull ? '' : 'L0 0'}Z`
  // Nothing divides a full ring, so no line leads from its edge to its hole.
  return `${edge}${isFull ? 'M' : 'L'}${place(inner, end)}${arcPath(inner, end, start)}Z`
}

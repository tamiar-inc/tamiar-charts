import { points, shapes, size } from './shapes.ts'

type Ring = [x: number, y: number][]

export type Country = {
  /** Null for a country that is only a point. */
  path: string | null
  /** A place in the middle of it. */
  x: number
  y: number
  /** The larger of its width and height, without parts far away. */
  extent: number
}

export type World = {
  size: { width: number; height: number }
  countries: Map<string, Country>
  /** Land that no code belongs to. */
  rest: string[]
  /** The country whose borders are around a place. */
  find: (x: number, y: number) => string | null
}

/** The shapes are written in whole numbers: one place, then steps from each to the next. */
const readRings = (path: string): Ring[] =>
  path
    .split('z')
    .filter(Boolean)
    .map((part) => {
      const numbers = part.match(/-?\d+/g)!.map(Number)
      const ring: Ring = []
      for (let at = 0; at < numbers.length; at += 2) {
        const [x, y] = ring.at(-1) ?? [0, 0]
        ring.push([x + numbers[at]!, y + numbers[at + 1]!])
      }
      return ring
    })

/** Whether a line to the left crosses the ring an odd number of times. */
function isInside(ring: Ring, x: number, y: number): boolean {
  let inside = false
  ring.forEach(([x1, y1], index) => {
    const [x2, y2] = ring.at(index - 1)!
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside
  })
  return inside
}

const area = (ring: Ring): number =>
  Math.abs(
    ring.reduce((sum, [x, y], index) => {
      const [x2, y2] = ring.at(index - 1)!
      return sum + x2 * y - x * y2
    }, 0),
  ) / 2

const largest = (rings: Ring[]): Ring =>
  rings.reduce((best, ring) => (area(ring) > area(best) ? ring : best))

function extentOf(ring: Ring): number {
  const length = (axis: 0 | 1) => {
    const places = ring.map((point) => point[axis])
    return Math.max(...places) - Math.min(...places)
  }
  return Math.max(length(0), length(1))
}

/** The middle of a ring, or a place in it where the middle is outside. */
function middle(main: Ring): [number, number] {
  const mean = (axis: 0 | 1) => main.reduce((sum, point) => sum + point[axis], 0) / main.length
  const [x, y] = [mean(0), mean(1)]
  if (isInside(main, x, y)) return [x, y]
  // Halfway through the widest stretch at that height.
  const crossings = main
    .flatMap(([x1, y1], index) => {
      const [x2, y2] = main.at(index - 1)!
      return y1 > y !== y2 > y ? [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)] : []
    })
    .sort((a, b) => a - b)
  let best: [number, number] = [x, x]
  for (let at = 0; at + 1 < crossings.length; at += 2) {
    const [from, to] = [crossings[at]!, crossings[at + 1]!]
    if (to - from > best[1] - best[0]) best = [from, to]
  }
  return [(best[0] + best[1]) / 2, y]
}

const outlines = shapes.map(([code, path]) => ({ code, path, rings: readRings(path) }))

export const world: World = {
  size,
  countries: new Map<string, Country>([
    ...outlines
      .filter(({ code }) => code)
      .map(({ code, path, rings }): [string, Country] => {
        const main = largest(rings)
        const [x, y] = middle(main)
        return [code, { path, x, y, extent: extentOf(main) }]
      }),
    ...points.map(([code, x, y]): [string, Country] => [code, { path: null, x, y, extent: 0 }]),
  ]),
  rest: outlines.filter(({ code }) => !code).map(({ path }) => path),
  find(x, y) {
    // A ring in another one is a hole, e.g. Lesotho in South Africa.
    const isIn = (rings: Ring[]) => rings.filter((ring) => isInside(ring, x, y)).length % 2 === 1
    return outlines.find(({ code, rings }) => code && isIn(rings))?.code ?? null
  },
}

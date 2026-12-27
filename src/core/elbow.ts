import { min } from 'd3-array'
import { type Direction, pointIn } from './direction.ts'
import { distanceTo } from './geometry.ts'
import type { Rect } from './layout.ts'
import type { RouteShape } from './route.ts'

/** A way at right angles: along its direction, and across it only in its lanes. */
export type Elbow = {
  direction: Direction
  start: number
  end: number
  /** Its places across the direction: one before each lane, and one after the last. */
  across: number[]
  lanes: number[]
}

type Point = { x: number; y: number }

/** Radius of a turn. */
export const TURN = 8
/** Places closer than this need no turn. */
const STRAIGHT = 0.5

function cornersOf({ direction, start, end, across, lanes }: Elbow): Point[] {
  const turns = lanes.flatMap((lane, index) => {
    const [from, to] = [across[index]!, across[index + 1]!]
    if (Math.abs(to - from) < STRAIGHT) return []
    return [pointIn(direction, lane, from), pointIn(direction, lane, to)]
  })
  return [pointIn(direction, start, across[0]!), ...turns, pointIn(direction, end, across.at(-1)!)]
}

/** An SVG path with round turns, as large as there is room for. */
export const elbowPath = (elbow: Elbow): string => roundPath(cornersOf(elbow))

function roundPath(corners: Point[]): string {
  const last = corners.length - 1
  return corners
    .map((corner, index) => {
      const { x, y } = corner
      if (index === 0 || index === last) return `${index === 0 ? 'M' : 'L'}${x} ${y}`
      const [before, after] = [corners[index - 1]!, corners[index + 1]!]
      const lengthTo = (other: Point) => Math.hypot(other.x - x, other.y - y)
      const radius = Math.min(
        TURN,
        lengthTo(before) / (index === 1 ? 1 : 2),
        lengthTo(after) / (index === last - 1 ? 1 : 2),
      )
      const toward = (other: Point) => {
        const share = radius / (lengthTo(other) || 1)
        return `${x + (other.x - x) * share} ${y + (other.y - y) * share}`
      }
      const isClockwise = (x - before.x) * (after.y - y) > (y - before.y) * (after.x - x)
      return `L${toward(before)}A${radius} ${radius} 0 0 ${isClockwise ? 1 : 0} ${toward(after)}`
    })
    .join('')
}

/**
 * One path for dashed ways that leave a place together and turn in the same lane. Each starts where
 * it parts from one that goes farther, as dashes drawn again and again over each other take seconds;
 * solid lines do not.
 */
export function forkPath(elbows: Elbow[]): string {
  const sideways = ({ across }: Elbow) => across[1]! - across[0]!
  const reached = new Set<number>()
  return elbows
    .toSorted((a, b) => Math.abs(sideways(b)) - Math.abs(sideways(a)))
    .map((elbow, index) => {
      const corners = cornersOf(elbow)
      const { direction, across, lanes } = elbow
      const side = Math.sign(sideways(elbow))
      const isPassed = reached.has(side) && Math.abs(sideways(elbow)) >= 2 * TURN
      reached.add(side)
      if (index === 0) return roundPath(corners)
      return isPassed
        ? roundPath([pointIn(direction, lanes[0]!, across[1]! - side * TURN), ...corners.slice(2)])
        : roundPath([pointIn(direction, lanes[0]! - TURN, across[0]!), ...corners.slice(1)])
    })
    .join('')
}

/** So far beside a box, nothing of a line can be seen in it. */
const MARGIN = 10
/** What is shorter is not worth a cut. */
const LEAST_CUT = 500

/**
 * A dashed path of those above without most of what is outside of a box, as browsers take time for
 * every dash, seen or not. The other dashes stay in their places.
 */
export function trimDashes(path: string, period: number, box: Rect): string {
  const [left, right] = [box.x - MARGIN, box.x + box.width + MARGIN]
  const [top, bottom] = [box.y - MARGIN, box.y + box.height + MARGIN]
  let trimmed = ''
  let [fromX, fromY, length] = [0, 0, 0]
  for (const [step] of path.matchAll(/[MLA][^MLA]*/g)) {
    const [x, y] = step.slice(1).split(' ').slice(-2).map(Number) as [number, number]
    const size = Math.hypot(x - fromX, y - fromY)
    const cut = (start: number, end: number) => {
      const placeAt = (at: number) =>
        `${fromX + ((x - fromX) * at) / size} ${fromY + ((y - fromY) * at) / size}`
      // A new path starts with a dash, so it has to start where there is one.
      const next = end - ((length + end) % period)
      if (next - start > LEAST_CUT) trimmed += `L${placeAt(start)}M${placeAt(next)}`
    }
    if (step.startsWith('L')) {
      const isAcross = Math.abs(x - fromX) > Math.abs(y - fromY)
      const isBeside = isAcross ? y < top || y > bottom : x < left || x > right
      const [from, to, low, high] = isAcross ? [fromX, x, left, right] : [fromY, y, top, bottom]
      const [enter, leave] = from < to ? [low - from, high - from] : [from - high, from - low]
      if (isBeside || enter >= size || leave <= 0) cut(0, size)
      else {
        cut(0, enter)
        cut(leave, size)
      }
      length += size
    } else length = step.startsWith('M') ? 0 : length + (size * Math.PI) / Math.SQRT2 / 2
    trimmed += step
    ;[fromX, fromY] = [x, y]
  }
  return trimmed
}

export function piecesOf(elbow: Elbow): Rect[] {
  const corners = cornersOf(elbow)
  return corners.slice(1).map(({ x, y }, index) => {
    const from = corners[index]!
    return {
      x: Math.min(x, from.x),
      y: Math.min(y, from.y),
      width: Math.abs(x - from.x),
      height: Math.abs(y - from.y),
    }
  })
}

export const elbows: RouteShape<Elbow> = {
  class: 'tc-wire-line',
  path: elbowPath,
  ends: ({ across }) => [across[0]!, across.at(-1)!],
  distance: (elbow, x, y) => min(piecesOf(elbow), (piece) => distanceTo(piece, x, y))!,
  /** On its last piece, which it shares with no other. */
  anchor(elbow) {
    const { x, y, width, height } = piecesOf(elbow).at(-1)!
    return { x: x + width / 2, y: y + height / 2 }
  },
}

type Turn = { from: number; to: number }

/**
 * A lane for each turn between two layers. Those that would meet get lanes of their own, in the
 * order in which the fewest cross.
 */
export function placeLanes(turns: Turn[], start: number, end: number): number[] {
  const isDown = ({ from, to }: Turn) => to > from
  const order = turns
    .filter(({ from, to }) => Math.abs(to - from) >= STRAIGHT)
    .sort(
      (a, b) =>
        Number(isDown(b)) - Number(isDown(a)) ||
        (isDown(a) ? b.from - a.from || b.to - a.to : a.from - b.from || a.to - b.to),
    )
  const meet = (a: Turn, b: Turn) =>
    Math.max(Math.min(a.from, a.to), Math.min(b.from, b.to)) - TURN <=
    Math.min(Math.max(a.from, a.to), Math.max(b.from, b.to))

  const tracks = new Map<Turn, number>()
  let count = 0
  for (const turn of order) {
    let track = 0
    for (const [other, taken] of tracks) if (meet(turn, other)) track = Math.max(track, taken + 1)
    tracks.set(turn, track)
    count = Math.max(count, track + 1)
  }
  return turns.map((turn) => {
    const track = tracks.get(turn)
    const share = track === undefined ? 1 / 2 : (track + 1) / (count + 1)
    return start + share * (end - start)
  })
}

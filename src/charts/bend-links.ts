import { group, min } from 'd3-array'
import { placeLanes } from '../core/elbow.ts'
import { countLayers, type Edge } from '../core/layers.ts'
import type { Blocks, Span } from '../core/place-blocks.ts'

/** Between the cards of a layer. */
export const GAP = 12
/** Between links side by side. */
export const LANE = 10
/** Between the end of a card's space and the first link. */
const INSET = GAP / 2 + 8
/** For a link that passes beside cards, and from the ends of that space to the link. */
export const PASS = 24
const BESIDE = 4

type Bend = {
  /** Where the link leaves its card, and where it meets the next one. */
  across: [number, number]
  /** Between two layers, from 0 to 1. */
  lane: number
}

/** Links that go straight wherever they can, and else turn once, before the last layer. */
export function bendLinks(
  { layers, edges }: { layers: number[]; edges: Edge[] },
  { starts, sizes, ways }: Blocks,
  /** Pixels of a column. */
  column: number,
  shift = 0,
  /** Between the ends of links, e.g. for their labels. */
  distance = LANE,
): { bends: Bend[]; lanes: number[] } {
  const reachOf = (node: number): Span => {
    const start = shift + starts[node]! * column
    return { start: start + INSET, end: start + sizes[node]! * column - INSET }
  }
  const isLong = (edge: number) => {
    const [from, to] = edges[edge]!
    return layers[to]! - layers[from]! > 1
  }
  /** Where a link can leave its node. */
  const exitOf = (edge: number): Span => {
    const { start, end } = reachOf(edges[edge]![0])
    if (!isLong(edge)) return { start, end }
    const way = ways[edge]!
    return {
      start: Math.max(start, shift + way.start * column + BESIDE),
      end: Math.min(end, shift + way.end * column - BESIDE),
    }
  }

  const counts = layers.map(() => 0)
  for (const [, to] of edges) counts[to]!++
  const isOnly = (edge: number) => counts[edges[edge]![1]] === 1
  const bends = edges.map((): Bend => ({ across: [0, 0], lane: 1 / 2 }))
  /** What crosses the space after each layer, wherever it turns. */
  const taken = Array.from({ length: countLayers(layers) }, (): number[] => [])
  const takenBy = (edge: number) => {
    const [from, to] = edges[edge]!
    return taken.slice(layers[from], layers[to])
  }
  const leave = (edge: number, place: number) => {
    bends[edge]!.across = [place, place]
    for (const own of takenBy(edge)) own.push(place)
  }

  const exitAt = (edge: number, exit: Span, isAhead: boolean) =>
    findFree(isAhead ? exit.end : exit.start, exit, takenBy(edge).flat(), LANE)

  const turning: { edge: number; exit: Span; target: Span; isAhead: boolean }[] = []
  // Those that have the least choice come first.
  const choiceOf = (edge: number) => (isOnly(edge) ? 0 : isLong(edge) ? 1 : 2)
  const order = edges.map((_, edge) => edge).sort((a, b) => choiceOf(a) - choiceOf(b))
  for (const edge of order) {
    const [exit, target] = [exitOf(edge), reachOf(edges[edge]![1])]
    const both = {
      start: Math.max(exit.start, target.start),
      end: Math.min(exit.end, target.end),
    }
    if (isOnly(edge)) leave(edge, middleOf(target))
    else if (both.start <= both.end) {
      leave(edge, findFree(middleOf(exit), both, takenBy(edge).flat(), distance))
    } else {
      const isAhead = target.start > exit.end
      turning.push({ edge, exit, target, isAhead })
      if (isLong(edge)) leave(edge, exitAt(edge, exit, isAhead))
    }
  }
  // The one that comes from farthest is the outermost, so that those side by side do not cross.
  const lengthOf = ({ exit, target }: (typeof turning)[number]) =>
    Math.abs(middleOf(target) - middleOf(exit))
  for (const { edge, exit, target, isAhead } of turning.sort((a, b) => lengthOf(b) - lengthOf(a))) {
    if (!isLong(edge)) leave(edge, exitAt(edge, exit, isAhead))
    const last = takenBy(edge).at(-1)!
    const end = findFree(isAhead ? target.start : target.end, target, last, distance)
    last.push(end)
    bends[edge]!.across[1] = end
  }

  const lanes = taken.map(() => 0)
  const byLayer = group(edges.keys(), (edge) => layers[edges[edge]![1]]!)
  for (const [layer, ending] of byLayer) {
    const turns = ending.map((edge) => {
      const [from, to] = bends[edge]!.across
      return { from, to }
    })
    const places = placeLanes(turns, 0, 1)
    ending.forEach((edge, index) => (bends[edge]!.lane = places[index]!))
    lanes[layer - 1] = new Set(
      places.filter((_, index) => turns[index]!.from !== turns[index]!.to),
    ).size
  }
  return { bends, lanes }
}

const middleOf = ({ start, end }: Span) => (start + end) / 2

/** The nearest place within a reach that keeps its distance from others, or the best there is. */
function findFree(wanted: number, { start, end }: Span, taken: number[], distance: number) {
  const nearest = Math.max(start, Math.min(end, wanted))
  const near = taken.filter((other) => start - other < distance && other - end < distance)
  let best = { place: nearest, room: 0 }
  for (let step = 0; step <= end - start; step += 2) {
    for (const place of [nearest + step, nearest - step]) {
      if (place < start || place > end) continue
      const room = min(near, (other) => Math.abs(other - place)) ?? distance
      if (room >= distance) return place
      if (room > best.room) best = { place, room }
    }
  }
  return best.place
}

import { max, min } from 'd3-array'
import { type Edge, listNext } from './layers.ts'

/** How far a node and all below it reach to each side of it, layer by layer. */
type Reach = { low: number[]; high: number[] }

/**
 * Place of each node across the layers, from 0 and in steps of one node: every parent over the
 * middle of its children, as close as they fit. So links to different parents never meet.
 */
export function placeTree(layers: number[], edges: readonly Edge[]): number[] {
  const children = listNext(layers.length, edges).map((own) => own.toSorted((a, b) => a - b))
  const offsets = layers.map(() => 0)
  const reaches: Reach[] = []

  /** Puts nodes side by side, around their middle. */
  const join = (nodes: number[]): Reach => {
    const [low, high]: [number[], number[]] = [[], []]
    const places = nodes.map((node) => {
      const own = reaches[node]!
      const place = Math.max(
        0,
        max(own.low, (edge, depth) => (high[depth] ?? -Infinity) + 1 - edge) ?? 0,
      )
      own.low.forEach((edge, depth) => (low[depth] ??= place + edge))
      own.high.forEach((edge, depth) => (high[depth] = place + edge))
      return place
    })
    const middle = (places.at(-1) ?? 0) / 2
    nodes.forEach((node, index) => (offsets[node] = places[index]! - middle))
    return { low: low.map((edge) => edge - middle), high: high.map((edge) => edge - middle) }
  }

  const fromRoot = layers.map((_, node) => node).sort((a, b) => layers[a]! - layers[b]!)
  for (const node of fromRoot.toReversed()) {
    const { low, high } = join(children[node]!)
    reaches[node] = { low: [0, ...low], high: [0, ...high] }
  }
  // While a tree arrives, there can be several.
  join(fromRoot.filter((node) => layers[node] === 0))
  for (const node of fromRoot) {
    for (const child of children[node]!) offsets[child]! += offsets[node]!
  }
  const first = min(offsets) ?? 0
  return offsets.map((offset) => offset - first)
}

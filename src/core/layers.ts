import { max, min } from 'd3-array'
import { spread } from './spread.ts'

/** From a node to another, by their places in a list. */
export type Edge = readonly [from: number, to: number]

/** The shortest way from a node to another along the edges, with both ends; null without one. */
export function findWay(start: number, end: number, next: number[][]): number[] | null {
  const before = new Map([[start, start]])
  const open = [start]
  for (const node of open) {
    if (node === end) {
      const way = [end]
      while (way[0] !== start) way.unshift(before.get(way[0]!)!)
      return way
    }
    for (const other of next[node]!) {
      if (before.has(other)) continue
      before.set(other, node)
      open.push(other)
    }
  }
  return null
}

/** The nodes that each node leads to. */
export function listNext(count: number, edges: readonly Edge[]): number[][] {
  const next = Array.from({ length: count }, (): number[] => [])
  for (const [from, to] of edges) next[from]!.push(to)
  return next
}

/** The nodes of a circle, if there is one. */
export function findCycle(count: number, edges: readonly Edge[]): number[] | null {
  const next = Array.from({ length: count }, (): number[] => [])
  for (const [from, to] of edges) {
    const way = findWay(to, from, next)
    if (way) return way
    next[from]!.push(to)
  }
  return null
}

/** The same edges, but each that closes a circle with those before it is turned around. */
export function withoutCycles(count: number, edges: readonly Edge[]): Edge[] {
  const next = Array.from({ length: count }, (): number[] => [])
  return edges.map(([from, to]) => {
    const turned: Edge = findWay(to, from, next) ? [to, from] : [from, to]
    next[turned[0]]!.push(turned[1])
    return turned
  })
}

/** Layer of each node: one after the last of those that lead to it. */
export function assignLayers(count: number, edges: readonly Edge[]): number[] {
  const layers = Array.from({ length: count }, () => 0)
  // As many rounds as the longest way, and no more nodes than that.
  for (let round = 0; round < count; round++) {
    let isDone = true
    for (const [from, to] of edges) {
      if (layers[to]! > layers[from]!) continue
      layers[to] = layers[from]! + 1
      isDone = false
    }
    if (isDone) break
  }
  return layers
}

type Place = { layer: number; size: number }
type Neighbor = { place: number; weight: number }

export type LayerRequest = {
  layers: number[]
  /** Space of each node and each edge across the layers. */
  sizes: number[]
  edges: readonly Edge[]
  edgeSizes: number[]
  gap: number
  length: number
}

const ROUNDS = 12

/** Where the neighbors of a place are on average; null without any. */
function meanOf(neighbors: Neighbor[], centers: number[]): number | null {
  if (neighbors.length === 0) return null
  let [sum, total] = [0, 0]
  for (const { place, weight } of neighbors) {
    sum += centers[place]! * weight
    total += weight
  }
  return sum / total
}

/** Places closer than this are the same, and differ by rounding only. */
const SAME = 0.01

/** Makes places that are the same equal, so that what stands there keeps the order it is given in. */
function level(places: number[]): number[] {
  const leveled = [...places]
  let last = -Infinity
  for (const index of places.map((_, index) => index).sort((a, b) => places[a]! - places[b]!)) {
    if (places[index]! - last < SAME) leveled[index] = last
    else last = places[index]!
  }
  return leveled
}

/**
 * Puts the nodes of each layer in an order with few crossings, close to what they are linked to.
 * Edges over several layers get a place in those between, so that they pass beside the nodes.
 */
export function placeLayers({ layers, sizes, edges, edgeSizes, gap, length }: LayerRequest): {
  centers: number[]
  ways: number[][]
} {
  const places: Place[] = sizes.map((size, node) => ({ layer: layers[node]!, size }))
  const segments: { from: number; to: number; weight: number }[] = []
  const between = edges.map(([from, to], edge) => {
    const passed: number[] = []
    let last = from
    // Edges for nobody still pull a little.
    const weight = edgeSizes[edge]! || 1e-6
    for (let layer = layers[from]! + 1; layer < layers[to]!; layer++) {
      const place = places.push({ layer, size: edgeSizes[edge]! }) - 1
      segments.push({ from: last, to: place, weight })
      passed.push(place)
      last = place
    }
    segments.push({ from: last, to, weight })
    return passed
  })

  const before = places.map((): Neighbor[] => [])
  const after = places.map((): Neighbor[] => [])
  for (const { from, to, weight } of segments) {
    after[from]!.push({ place: to, weight })
    before[to]!.push({ place: from, weight })
  }
  const byLayer: number[][] = []
  places.forEach(({ layer }, place) => (byLayer[layer] ??= []).push(place))
  /** Moves the places of each layer towards their neighbors, forth and back. */
  const settle = (
    layerings: number[][],
    start: number,
    arrange: (wanted: number[], layer: number[]) => number[],
  ): number[] => {
    const centers = places.map(() => start)
    const move = (layer: number[], neighbors: Neighbor[][]) => {
      const wanted = layer.map((place) => meanOf(neighbors[place]!, centers) ?? centers[place]!)
      const arranged = arrange(wanted, layer)
      layer.forEach((place, index) => (centers[place] = arranged[index]!))
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (const layer of layerings) move(layer, before)
      for (const layer of layerings.toReversed()) move(layer, after)
    }
    return centers
  }

  // The order is found without any sizes, so that it is the same in a chart of any height.
  const ranks = settle(byLayer, 0, (wanted) => spread(level(wanted), 1, -Infinity, Infinity))
  const ordered = byLayer.map((layer) => layer.toSorted((a, b) => ranks[a]! - ranks[b]!))
  const spaces = new Map(
    ordered.map((layer) => [layer, layer.map((place) => places[place]!.size + gap)]),
  )
  const centers = settle(ordered, length / 2, (wanted, layer) =>
    spread(wanted, spaces.get(layer)!, -gap / 2, length + gap / 2, true),
  )
  // In the middle of the space, wherever the rounds have moved it all.
  const top = min(places, ({ size }, place) => centers[place]! - size / 2) ?? 0
  const bottom = max(places, ({ size }, place) => centers[place]! + size / 2) ?? 0
  const shifted = centers.map((center) => center + (length - top - bottom) / 2)
  return {
    centers: shifted.slice(0, sizes.length),
    ways: between.map((passed) => passed.map((place) => shifted[place]!)),
  }
}

export const countLayers = (layers: number[]): number => (max(layers) ?? 0) + 1

/** The space the fullest layer needs. */
export function layerLength({
  layers,
  sizes,
  edges,
  edgeSizes,
  gap,
}: Omit<LayerRequest, 'length'>) {
  const lengths = Array.from({ length: countLayers(layers) }, () => -gap)
  layers.forEach((layer, node) => (lengths[layer]! += sizes[node]! + gap))
  edges.forEach(([from, to], edge) => {
    for (let layer = layers[from]! + 1; layer < layers[to]!; layer++) {
      lengths[layer]! += edgeSizes[edge]! + gap
    }
  })
  return Math.max(0, max(lengths) ?? 0)
}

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
    const weight = Math.max(1, edgeSizes[edge]!)
    for (let layer = layers[from]! + 1; layer < layers[to]!; layer++) {
      const place = places.push({ layer, size: edgeSizes[edge]! }) - 1
      segments.push({ from: last, to: place, weight })
      passed.push(place)
      last = place
    }
    segments.push({ from: last, to, weight })
    return passed
  })

  const byLayer: number[][] = []
  places.forEach(({ layer }, place) => (byLayer[layer] ??= []).push(place))
  const centers = places.map(() => length / 2)
  const before = places.map((): typeof segments => [])
  const after = places.map((): typeof segments => [])
  for (const segment of segments) {
    after[segment.from]!.push(segment)
    before[segment.to]!.push(segment)
  }
  const settle = (layer: number[], neighbors: (typeof segments)[], end: 'from' | 'to') => {
    const wanted = layer.map((place) => {
      const linked = neighbors[place]!
      if (linked.length === 0) return centers[place]!
      const weight = linked.reduce((sum, item) => sum + item.weight, 0)
      return linked.reduce((sum, item) => sum + centers[item[end]]! * item.weight, 0) / weight
    })
    const placed = spread(
      wanted,
      layer.map((place) => places[place]!.size + gap),
      -gap / 2,
      length + gap / 2,
    )
    layer.forEach((place, index) => (centers[place] = placed[index]!))
  }
  for (let round = 0; round < ROUNDS; round++) {
    for (const layer of byLayer) settle(layer, before, 'from')
    for (const layer of byLayer.toReversed()) settle(layer, after, 'to')
  }
  // In the middle of the space, wherever the rounds have moved it all.
  const top = Math.min(...places.map(({ size }, place) => centers[place]! - size / 2))
  const bottom = Math.max(...places.map(({ size }, place) => centers[place]! + size / 2))
  const shifted = centers.map((center) => center + (length - top - bottom) / 2)
  return {
    centers: shifted.slice(0, sizes.length),
    ways: between.map((passed) => passed.map((place) => shifted[place]!)),
  }
}

/** The space the fullest layer needs. */
export function layerLength({
  layers,
  sizes,
  edges,
  edgeSizes,
  gap,
}: Omit<LayerRequest, 'length'>) {
  const lengths = Array.from({ length: Math.max(0, ...layers) + 1 }, () => -gap)
  layers.forEach((layer, node) => (lengths[layer]! += sizes[node]! + gap))
  edges.forEach(([from, to], edge) => {
    for (let layer = layers[from]! + 1; layer < layers[to]!; layer++) {
      lengths[layer]! += edgeSizes[edge]! + gap
    }
  })
  return Math.max(0, ...lengths)
}

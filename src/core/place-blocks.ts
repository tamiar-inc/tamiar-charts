import { max, min } from 'd3-array'
import type { Edge } from './layers.ts'

/** Places across the layers, in columns: a node without parts takes at least one. */
export type Blocks = {
  size: number
  starts: number[]
  sizes: number[]
  /** The space in which each link gets to the layer before its end, if there are any in between. */
  ways: Span[]
}

export type Span = { start: number; end: number }

/** A part of the space below a node, free after a layer. */
type Stretch = Span & { until: number }

/** A node and all that only it leads to, from 0 on. The stretches lie side by side. */
type Region = { size: number; stretches: Stretch[]; nodes: number[] }

const SAME = 1e-9

/**
 * Every node over all of its parts, and as wide as they are: links from one node to its parts go
 * straight down. A node with several links to it stands in what is free below, if it can over the
 * whole width from the first to the last of them.
 */
export function placeBlocks(
  layers: number[],
  edges: readonly Edge[],
  /** Columns for a link that passes beside the parts of a node. */
  pass: number,
): Blocks {
  const order = layers.map((_, node) => node).sort((a, b) => layers[a]! - layers[b]!)
  const into = layers.map((): number[] => [])
  const passing = layers.map((): number[] => [])
  edges.forEach(([from, to], edge) => {
    into[to]!.push(edge)
    if (layers[to]! - layers[from]! > 1) passing[from]!.push(edge)
  })
  const { owners, owned } = findOwners(
    order,
    into.map((own) => own.map((edge) => edges[edge]![0])),
  )

  const regions: Region[] = []
  /** Within the region of the owner. */
  const starts = layers.map(() => 0)
  const scales = layers.map(() => 1)
  /** Within the region of the node that they come from. */
  const passes: Span[] = edges.map(() => ({ start: 0, end: 0 }))

  /** Where a link comes from, within the region of a node above. */
  const spanIn = (edge: number, owner: number): Span => {
    let node = edges[edge]![0]
    const isBeside = owned[node]!.length > 0 && passing[node]!.includes(edge)
    let { start, end } = isBeside ? passes[edge]! : { start: 0, end: regions[node]!.size }
    while (node !== owner) {
      start = starts[node]! + scales[node]! * start
      end = starts[node]! + scales[node]! * end
      node = owners[node]!
    }
    return { start, end }
  }

  const put = (region: Region, node: number, start: number, size: number) => {
    const scale = size / regions[node]!.size
    starts[node] = start
    scales[node] = scale
    region.nodes.push(node)
    const own = scaled(regions[node]!.stretches, scale, start)
    if (start === region.size) for (const stretch of own) append(region.stretches, stretch)
    else region.stretches = replace(region.stretches, own)
    region.size = region.stretches.at(-1)!.end
  }

  const widen = (region: Region, links: number[], scale: number) => {
    region.size *= scale
    region.stretches = scaled(region.stretches, scale)
    for (const node of region.nodes) {
      starts[node]! *= scale
      scales[node]! *= scale
    }
    for (const edge of links) passes[edge] = scaled([passes[edge]!], scale)[0]!
  }

  /** `layers.length` stands for the space around all nodes. */
  const build = (node: number): Region => {
    const links = passing[node] ?? []
    const until = (edge: number) => layers[edges[edge]![1]]! - 1
    const parts = owned[node]!
    if (parts.length === 0) {
      const size = Math.max(1, links.length * pass)
      const step = size / Math.max(1, links.length)
      const spans = links.map((_, index) => ({ start: index * step, end: (index + 1) * step }))
      links.forEach((edge, index) => (passes[edge] = spans[index]!))
      const stretches = spans.map((span, index) => ({ ...span, until: until(links[index]!) }))
      const free = { start: 0, end: size, until: layers[node] ?? 0 }
      return { size, stretches: stretches.length > 0 ? stretches : [free], nodes: [] }
    }

    const region: Region = { size: 0, stretches: [], nodes: [] }
    const isShared = (part: number) => into[part]!.length > 1
    for (const part of parts) {
      if (!isShared(part)) put(region, part, region.size, regions[part]!.size)
    }
    for (const edge of links) {
      passes[edge] = { start: region.size, end: region.size + pass }
      region.stretches.push({ ...passes[edge], until: until(edge) })
      region.size += pass
    }
    for (const part of parts) {
      if (!isShared(part)) continue
      const { size } = regions[part]!
      const isFree = region.stretches.every((stretch) => stretch.until < layers[part]!)
      if (isFree && size > region.size) widen(region, links, size / region.size)
      const spans = into[part]!.map((edge) => spanIn(edge, node))
      const place = choosePlace(region, layers[part]!, size, spans)
      put(region, part, place.start, place.end - place.start)
    }
    return region
  }
  for (const node of order.toReversed()) regions[node] = build(node)
  const { size } = build(layers.length)

  const sizes = regions.map((region) => region.size)
  for (const node of order) {
    const owner = owners[node]!
    if (owner < layers.length) {
      starts[node] = starts[owner]! + scales[owner]! * starts[node]!
      scales[node]! *= scales[owner]!
    }
    sizes[node]! *= scales[node]!
  }
  const ways = passes.map(({ start, end }, edge) => {
    const [from] = edges[edge]!
    return {
      start: starts[from]! + scales[from]! * start,
      end: starts[from]! + scales[from]! * end,
    }
  })
  return { size, starts, sizes, ways }
}

/** The nearest node that all ways to a node pass, and what each owns so, from the top down. */
function findOwners(order: number[], before: number[][]) {
  const none = order.length
  const owners: number[] = []
  const depths: number[] = []
  const owned = Array.from({ length: none + 1 }, (): number[] => [])
  depths[none] = 0
  const meet = (a: number, b: number) => {
    let [one, other] = [a, b]
    while (one !== other) {
      if (depths[one]! >= depths[other]!) one = owners[one]!
      else other = owners[other]!
    }
    return one
  }
  for (const node of order) {
    const owner = before[node]!.length > 0 ? before[node]!.reduce(meet) : none
    owners[node] = owner
    depths[node] = depths[owner]! + 1
    owned[owner]!.push(node)
  }
  return { owners, owned }
}

/** The free space at a layer where most links go straight down, and else the nearest one. */
function choosePlace(region: Region, layer: number, size: number, spans: Span[]): Span {
  const free: Span[] = []
  for (const { start, end, until } of region.stretches) {
    if (until >= layer) continue
    if (free.at(-1)?.end === start) free.at(-1)!.end = end
    else free.push({ start, end })
  }
  // Beside everything there is always room.
  if (free.at(-1)?.end !== region.size) free.push({ start: region.size, end: region.size })
  const [low, high] = [min(spans, ({ start }) => start)!, max(spans, ({ end }) => end)!]
  const places = free
    .filter(({ start, end }) => end - start >= size - SAME || end === region.size)
    .map((space) => {
      const from = Math.min(Math.max(low, space.start), space.end)
      const to = Math.max(from, Math.min(high, space.end))
      const wide = Math.max(size, to - from)
      const last = Math.max(space.start, space.end - wide)
      const start = Math.min(last, Math.max(space.start, (from + to - wide) / 2))
      const middle = start + wide / 2
      const straight = spans.filter(
        (span) => span.start + SAME >= space.start && span.end - SAME <= space.end,
      )
      return {
        start,
        end: start + wide,
        cost:
          (Math.abs(middle - (low + high) / 2) + Math.max(0, start + wide - region.size)) /
          (straight.length + 1),
      }
    })
  return places.reduce((best, place) => (place.cost < best.cost - SAME ? place : best))
}

const scaled = <Item extends Span>(items: Item[], scale: number, start = 0): Item[] =>
  items.map((item) => ({
    ...item,
    start: start + item.start * scale,
    end: start + item.end * scale,
  }))

/** Stretches with others in place of what was there, and as few as possible. */
function replace(stretches: Stretch[], added: Stretch[]): Stretch[] {
  const [start, end] = [added[0]!.start, added.at(-1)!.end]
  const before = stretches
    .filter((other) => other.start < start - SAME)
    .map((other) => ({ ...other, end: Math.min(other.end, start) }))
  const after = stretches
    .filter((other) => other.end > end + SAME)
    .map((other) => ({ ...other, start: Math.max(other.start, end) }))
  const joined: Stretch[] = []
  for (const stretch of [...before, ...added, ...after]) append(joined, stretch)
  return joined
}

function append(stretches: Stretch[], stretch: Stretch): void {
  const last = stretches.at(-1)
  if (last?.until === stretch.until) last.end = stretch.end
  else stretches.push({ ...stretch })
}

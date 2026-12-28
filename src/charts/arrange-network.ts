import { max } from 'd3-array'
import { ceilPixels } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { countLayers, type Edge, layerLength, placeLayers } from '../core/layers.ts'
import type { Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import type { MetricLink } from '../core/read-graph.ts'
import { type Elbow, elbowPath, placeLanes, TURN } from '../core/elbow.ts'
import type { Wire } from './graph.ts'
import {
  type Arrange,
  ARROW,
  arrowMark,
  BETWEEN,
  CARD,
  cardHeight,
  GAP,
  labelMark,
  lineMark,
  type Metrics,
  MOST_BETWEEN,
} from './metric-links.ts'

/** Room for a link that passes beside cards. */
const PASS = 6
/** Room for the turns between two layers, if labels take the rest. */
const TURNS = 24
/** Between a link that turns and what it comes from or leads to. */
const INSET = ARROW + TURN / 2
/** Between a label and the ends of its piece of a link. */
const BESIDE = ARROW + 3

/** The least height that the cards need. */
export function networkHeight(metrics: Metrics): number {
  const { layers, edges } = metrics
  const high = cardHeight(metrics)
  return layerLength({
    layers,
    edges,
    sizes: layers.map(() => high),
    edgeSizes: edges.map(() => PASS),
    gap: GAP,
  })
}

/** Any graph, from cause to effect. */
export const arrangeNetwork: Arrange = (metrics, size, measure) => {
  const { options, layers, edges } = metrics
  const { nodes, links } = options
  const high = cardHeight(metrics)
  const count = countLayers(layers)
  const labels = links.map(({ label = '' }) => label)
  const widest = max(labels, measure) ?? 0
  const labelRoom = widest && Math.min(widest + 2 * BESIDE, MOST_BETWEEN - TURNS)
  const least = Math.max(BETWEEN, labelRoom && TURNS + labelRoom)
  const wide = Math.max(CARD.width, Math.min(CARD.most, (size.width - (count - 1) * least) / count))
  const between =
    count > 1
      ? Math.min(MOST_BETWEEN, Math.max(least, (size.width - count * wide) / (count - 1)))
      : 0
  const width = Math.max(size.width, ceilPixels(count * wide + (count - 1) * between))
  const height = Math.max(size.height, networkHeight(metrics))
  const { centers, ways } = placeLayers({
    layers,
    edges,
    sizes: nodes.map(() => high),
    edgeSizes: links.map(() => PASS),
    gap: GAP,
    length: height,
  })
  const columns: Columns = {
    at: Array.from({ length: count }, (_, layer) => layer * (wide + between)),
    size: wide,
  }
  const boxes = nodes.map((_, index): Rect => ({
    x: columns.at[layers[index]!]!,
    y: centers[index]! - high / 2,
    width: wide,
    height: high,
  }))
  const wires = connectLayers({
    edges,
    layers,
    columns,
    ways,
    ...placePorts(edges, centers, ways, high),
    insets: [INSET, Math.max(INSET, labelRoom)],
  })
  return {
    width,
    height,
    boxes,
    wires,
    marks: wires.flatMap(({ route }, index) =>
      linkMarks(links[index]!, route, edges[index]![0] === links[index]!.target),
    ),
    labels: placeLabels(wires, labels, labelRoom - 2 * BESIDE, measure),
  }
}

/** Links meet a card one below the other, in the order of what is at their other end. */
function placePorts(edges: Edge[], centers: number[], ways: number[][], high: number) {
  const all = edges.map((_, index) => index)
  const ports = (end: 0 | 1): number[] => {
    const placed: number[] = []
    centers.forEach((center, node) => {
      const toward = (link: number) =>
        ways[link]!.at(end === 0 ? 0 : -1) ?? centers[edges[link]![end === 0 ? 1 : 0]]!
      const own = all
        .filter((link) => edges[link]![end] === node)
        .sort((a, b) => toward(a) - toward(b))
      const step = Math.min(14, (high - 16) / Math.max(1, own.length - 1))
      own.forEach((link, index) => {
        placed[link] = center + (index - (own.length - 1) / 2) * step
      })
    })
    return placed
  }
  return { starts: ports(0), ends: ports(1) }
}

type Columns = { at: number[]; size: number }

/** Links from left to right that turn only between the layers, given their places at each. */
function connectLayers({
  edges,
  layers,
  columns,
  starts,
  ways,
  ends,
  insets: [before, after],
}: {
  edges: Edge[]
  layers: number[]
  columns: Columns
  starts: number[]
  ways: number[][]
  ends: number[]
  /** Room after a layer and before the next one in which no link turns. */
  insets: [number, number]
}): Wire<Elbow>[] {
  const { at, size } = columns
  const wires = edges.map(([from, to], link): Wire<Elbow> => ({
    from,
    to,
    route: {
      direction: 'right',
      start: at[layers[from]!]! + size,
      end: at[layers[to]!]!,
      across: straighten([starts[link]!, ...ways[link]!, ends[link]!]),
      lanes: [],
    },
  }))
  at.slice(1).forEach((next, layer) => {
    const passing = wires.filter(({ from, to }) => layers[from]! <= layer && layer < layers[to]!)
    const turns = passing.map(({ route: { across, lanes } }) => ({
      from: across[lanes.length]!,
      to: across[lanes.length + 1]!,
    }))
    const lanes = placeLanes(turns, at[layer]! + size + before, next - after)
    passing.forEach(({ route }, index) => route.lanes.push(lanes[index]!))
  })
  return wires
}

/** How far a link can move beside the nodes that it passes. */
const SHIFT = 4

/** Without turns that are too small to be of use. Both ends stay. */
function straighten(across: number[]): number[] {
  const places = [...across]
  const follow = (index: number, other: number) => {
    if (Math.abs(places[index]! - places[other]!) <= SHIFT) places[index] = places[other]!
  }
  for (let index = places.length - 2; index > 0; index--) follow(index, index + 1)
  for (let index = 1; index < places.length - 1; index++) follow(index, index - 1)
  return places
}

/** A line that ends in an arrow at its target. */
function linkMarks({ kind }: MetricLink, route: Elbow, isBack: boolean): Mark[] {
  const { start, end, across } = route
  const line = isBack ? { ...route, start: start + ARROW } : { ...route, end: end - ARROW }
  return [
    lineMark(elbowPath(line), kind),
    arrowMark(isBack ? start : end, across.at(isBack ? 0 : -1)!, route.direction, isBack),
  ]
}

/** Each before the end of its link, or where else no other stands; the tooltip has them all. */
function placeLabels(
  wires: Wire<Elbow>[],
  labels: string[],
  room: number,
  measure: Measure,
): DataLabelMark[] {
  const taken: Rect[] = []
  const isFree = (box: Rect) =>
    taken.every(
      (other) =>
        box.x > other.x + other.width + 4 ||
        other.x > box.x + box.width + 4 ||
        Math.abs(box.y - other.y) >= 14,
    )
  return wires.flatMap(({ route }, index): DataLabelMark[] => {
    if (!labels[index]) return []
    const label = truncate(labels[index], room, measure)
    const width = measure(label)
    const { start, end, across, lanes } = route
    const last = { x: end - BESIDE - width / 2, y: across.at(-1)! }
    const others = lanes.toReversed().flatMap((lane, gap) => {
      const [before, after] = [across.at(-2 - gap)!, across.at(-1 - gap)!]
      return [1 / 2, 1 / 3, 2 / 3].map((share) => ({
        x: Math.max(start + BESIDE + width / 2, lane),
        y: before + (after - before) * share,
      }))
    })
    const found = [last, ...others]
      .map(({ x, y }) => ({ x, y, box: { x: x - width / 2, y: y - 7, width, height: 14 } }))
      .find(({ box }) => isFree(box))
    if (!found) return []
    taken.push(found.box)
    return [labelMark(found.x, found.y, label)]
  })
}

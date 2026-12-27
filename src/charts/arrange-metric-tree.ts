import { max } from 'd3-array'
import { pointIn } from '../core/direction.ts'
import { type Elbow, elbowPath, elbows, piecesOf } from '../core/elbow.ts'
import { ceilPixels } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import { countLayers } from '../core/layers.ts'
import type { Highlight } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import { type Blocks, placeBlocks } from '../core/place-blocks.ts'
import { LINES } from '../view/metric-cards.ts'
import { bendLinks, GAP, LANE, PASS } from './bend-links.ts'
import { NODES, type Wire } from './graph.ts'
import { type Arrange, labelMark, lineMark, type MetricCard, type Metrics } from './metric-links.ts'

const CARD = { least: 108, most: 220 }
const PADDING = { x: 10, y: 8 }
/** Between two layers. */
const BETWEEN = { least: 28, most: 48 }
/** Room for labels on the last piece of the links. */
const LABEL = 18
const MOST_LABEL = 96
/** Of a column, to know how many links turn before the size of the chart is known. */
const USUAL = 160
/** What is measured is smaller and lighter than the texts of a card that are never cut off. */
const BOLD = 1.08
const VALUE_SCALE = (28 / 11) * BOLD
const QUIET_SCALE = 14 / 11
/** Before a change. */
const ARROW = 12

function heightOfCards(cards: MetricCard[]): number {
  const has = (key: 'sublabel' | 'value' | 'change') =>
    cards.some((card) => card[key] !== undefined) ? LINES[key] : 0
  return 2 * PADDING.y + LINES.label + has('sublabel') + has('value') + has('change')
}

/** The layers that a link with a label leads to. */
const namedLayers = ({ options, layers, edges }: Metrics) =>
  new Set(edges.flatMap(([, to], edge) => (options.links[edge]!.label ? layers[to]! : [])))

/** Space after each layer for the links that turn there, and for labels. */
function spaceAfter(metrics: Metrics, lanes: number[], label: number): number[] {
  const named = namedLayers(metrics)
  return Array.from(
    { length: countLayers(metrics.layers) - 1 },
    (_, layer) =>
      Math.max(BETWEEN.least, (lanes[layer]! + 1) * LANE) + (named.has(layer + 1) ? label : 0),
  )
}

const blocksOf = ({ options, layers, edges, cards }: Metrics): Blocks => {
  const least = options.direction === 'down' ? CARD.least : heightOfCards(cards)
  return placeBlocks(layers, edges, PASS / (least + GAP))
}

const sum = (sizes: number[]) => sizes.reduce((total, size) => total + size, 0)

const spaceBelow = (metrics: Metrics, blocks: Blocks) =>
  spaceAfter(metrics, bendLinks(metrics, blocks, USUAL).lanes, LABEL)

export function metricTreeHeight(metrics: Metrics): number {
  const { options, layers, cards } = metrics
  const blocks = blocksOf(metrics)
  const high = heightOfCards(cards)
  return options.direction === 'down'
    ? countLayers(layers) * high + sum(spaceBelow(metrics, blocks))
    : ceilPixels(blocks.size * (high + GAP) - GAP)
}

/** Every metric over its parts, as wide as they are together, or beside them and as high. */
export const arrangeMetricTree: Arrange = (metrics, size, measure) => {
  const { options, layers, edges, cards } = metrics
  const { links, direction } = options
  const isDown = direction === 'down'
  const blocks = blocksOf(metrics)
  const count = countLayers(layers)
  const high = heightOfCards(cards)
  const labels = links.map(({ label = '' }) => label)
  const widest = Math.min(MOST_LABEL, max(labels, measure) ?? 0)
  const needed = cards.map(({ value = '', change, quiet }) => {
    const wide = Math.max(
      measure(value) * (quiet ? QUIET_SCALE : VALUE_SCALE),
      change ? measure(change.text) * BOLD + ARROW : 0,
    )
    return Math.max(CARD.least, wide + 2 * PADDING.x + 2)
  })

  // Across the direction, in columns of one size.
  const [least, most, across] = isDown
    ? [max(needed, (width, node) => (width + GAP) / blocks.sizes[node]!)!, CARD.most, size.width]
    : [high + GAP, high * 1.5, size.height]
  const column = Math.max(least, Math.min(most + GAP, (across + GAP) / blocks.size))
  const span = ceilPixels(blocks.size * column - GAP)
  const breadth = Math.max(across, span)
  const shift = (breadth - span - GAP) / 2
  const { bends, lanes } = bendLinks(
    metrics,
    blocks,
    column,
    shift,
    widest > 0 ? (isDown ? widest + 10 : 18) : LANE,
  )

  // Along it.
  const labelRoom = isDown ? LABEL : widest + 16
  const spaces = isDown ? spaceBelow(metrics, blocks) : spaceAfter(metrics, lanes, labelRoom)
  const along = isDown ? size.height : size.width
  const depth = isDown
    ? high
    : Math.max(max(needed)!, Math.min(CARD.most, (along - sum(spaces)) / count))
  const free = Math.max(0, along - sum(spaces) - count * depth) / Math.max(1, count - 1)
  const between = spaces.map((space) => space + Math.min(free, BETWEEN.most - BETWEEN.least))
  const offsets = [0]
  for (const space of between) offsets.push(offsets.at(-1)! + depth + space)
  const length = Math.max(along, ceilPixels(offsets.at(-1)! + depth))

  const boxes = layers.map((layer, node): Rect => {
    const start = shift + blocks.starts[node]! * column + GAP / 2
    const wide = blocks.sizes[node]! * column - GAP
    const at = pointIn(direction, offsets[layer]!, start)
    return isDown ? { ...at, width: wide, height: depth } : { ...at, width: depth, height: wide }
  })
  const named = namedLayers(metrics)
  const wires = edges.map(([from, to], edge): Wire<Elbow> => {
    const { across, lane } = bends[edge]!
    const layer = layers[to]!
    const end = offsets[layer]!
    const start = end - between[layer - 1]!
    return {
      from,
      to,
      route: {
        direction,
        start: offsets[layers[from]!]! + depth,
        end,
        across,
        lanes: [start + lane * (end - (named.has(layer) ? labelRoom : 0) - start)],
      },
    }
  })

  const names = placeLabels(wires, labels, labelRoom, breadth, measure)
  return {
    width: isDown ? breadth : length,
    height: isDown ? length : breadth,
    boxes,
    wires,
    marks: wires.map(({ route }, index) => lineMark(elbowPath(route), links[index]!.kind)),
    labels: names.flatMap((name) => (name ? labelMark(name.x, name.y, name.label) : [])),
    /** Below the texts of a card, or where a link ends, as no other one is near there. */
    anchor({ index, series }) {
      if (series !== NODES) {
        const { across, end } = wires[index]!.route
        return pointIn(direction, end - 4, across.at(-1)!)
      }
      const { x, y, width, height } = boxes[index]!
      return { x: x + width / 2, y: y + (height + high) / 2 + 16 }
    },
    highlight({ index, series }) {
      const shown = series === NODES ? waysOf(index, metrics) : [index]
      const lines = shown.map((link): Highlight => {
        const [{ route }, name] = [wires[link]!, names[link]]
        const last = { ...route, across: route.across.slice(-1), lanes: [] }
        const d = name
          ? elbowPath({ ...route, end: name.start }) + elbowPath({ ...last, start: name.end })
          : elbowPath(route)
        return { kind: 'path', class: elbows.class, d }
      })
      if (series !== NODES) return lines
      return [...lines, { kind: 'rect', class: 'tc-outline', ...boxes[index]!, rx: 6 }]
    },
  }
}

/** All links from a node up to the root, and those to its parts. */
function waysOf(node: number, { layers, edges }: Metrics): number[] {
  const above = new Set([node])
  const upward = edges
    .map((_, edge) => edge)
    .sort((a, b) => layers[edges[b]![1]]! - layers[edges[a]![1]]!)
    .filter((edge) => {
      const [from, to] = edges[edge]!
      if (!above.has(to)) return false
      above.add(from)
      return true
    })
  return [...upward, ...edges.flatMap(([from], edge) => (from === node ? [edge] : []))]
}

/** Where a label takes the place of its link. */
type Name = { x: number; y: number; label: string; start: number; end: number }

/**
 * On the last piece of each link and inside the chart, unless another label or link is there; the
 * tooltip has them all.
 */
function placeLabels(
  wires: Wire<Elbow>[],
  labels: string[],
  room: number,
  breadth: number,
  measure: Measure,
): (Name | null)[] {
  const pieces = wires.map(({ route }) => piecesOf(route))
  const taken: Rect[] = []
  return wires.map(({ route: { direction, end, across } }, index) => {
    if (!labels[index]) return null
    const isDown = direction === 'down'
    const label = truncate(labels[index], MOST_LABEL, measure)
    const [width, height] = [measure(label) + 8, LABEL - 2]
    const along = end - room / 2 - 1
    const { x, y } = pointIn(direction, along, across.at(-1)!)
    const left = isDown ? Math.max(0, Math.min(breadth - width, x - width / 2)) : x - width / 2
    const box = { x: left, y: y - height / 2, width, height }
    const others = pieces.filter((_, link) => link !== index).flat()
    if ([...taken, ...others].some((other) => isOver(box, other))) return null
    taken.push(box)
    const half = (isDown ? height : width) / 2
    return { x: left + width / 2, y, label, start: along - half, end: along + half }
  })
}

/** Whether two boxes are closer than half the width of a line, which is a box without a width. */
const isOver = (a: Rect, b: Rect) =>
  a.x < b.x + b.width + 1 &&
  b.x < a.x + a.width + 1 &&
  a.y < b.y + b.height + 1 &&
  b.y < a.y + a.height + 1

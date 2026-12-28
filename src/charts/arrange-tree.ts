import { group, max } from 'd3-array'
import { ceilPixels } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import { countLayers } from '../core/layers.ts'
import type { Mark } from '../core/marks.ts'
import { truncate } from '../core/measure.ts'
import { placeTree } from '../core/place-tree.ts'
import type { MetricLink } from '../core/read-graph.ts'
import { type Elbow, elbowPath, forkPath, TURN } from '../core/elbow.ts'
import { pointIn } from '../core/direction.ts'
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

/** From a parent to where its links part, if they need the room after it for labels. */
const TRUNK = 20
/** Between two layers of a tree that goes down. */
const BELOW = { least: BETWEEN, labeled: 56, most: 72 }

const hasLabels = ({ options }: Metrics) => options.links.some(({ label }) => label)

const spaceBelow = (metrics: Metrics) => (hasLabels(metrics) ? BELOW.labeled : BELOW.least)

const lengthOf = (count: number, size: number, gap: number) => count * (size + gap) - gap

const countSlots = (places: number[]) => (max(places) ?? 0) + 1

/** The least height that the cards need. */
export function treeHeight(metrics: Metrics): number {
  const { options, layers, edges } = metrics
  const high = cardHeight(metrics)
  return options.direction === 'down'
    ? lengthOf(countLayers(layers), high, spaceBelow(metrics))
    : lengthOf(countSlots(placeTree(layers, edges)), high, GAP)
}

/** A tree from its root: the links of a parent leave it as one, and part between the layers. */
export const arrangeTree: Arrange = (metrics, size, measure) => {
  const { options, layers, edges } = metrics
  const { links, direction } = options
  const high = cardHeight(metrics)
  const isDown = direction === 'down'
  const places = placeTree(layers, edges)
  const [count, slots] = [countLayers(layers), countSlots(places)]
  const labels = links.map(({ label = '' }) => label)
  const widest = max(labels, measure) ?? 0
  const [least, most] = isDown
    ? [spaceBelow(metrics), BELOW.most]
    : [
        Math.min(MOST_BETWEEN, Math.max(BETWEEN, widest && TRUNK + TURN + widest + 12)),
        MOST_BETWEEN,
      ]
  const room = isDown ? (size.width + GAP) / slots - GAP : (size.width + least) / count - least
  const wide = Math.max(CARD.width, Math.min(CARD.most, room))

  // Along the direction, and across it.
  const [depth, breadth] = isDown ? [high, wide] : [wide, high]
  const space = isDown ? size.height : size.width
  const between =
    count > 1 ? Math.min(most, Math.max(least, (space - count * depth) / (count - 1))) : 0
  const length = ceilPixels(lengthOf(count, depth, between))
  const span = ceilPixels(lengthOf(slots, breadth, GAP))
  const width = Math.max(size.width, isDown ? span : length)
  const height = Math.max(size.height, isDown ? length : span)
  const first = ((isDown ? width : height) - span) / 2
  const boxes = places.map((place, index): Rect => {
    const along = layers[index]! * (depth + between)
    const across = first + place * (breadth + GAP)
    return { width: wide, height: high, ...pointIn(direction, along, across) }
  })

  const trunk = Math.min(between / 2, hasLabels(metrics) ? TRUNK : Infinity)
  const middleOf = (node: number) => first + places[node]! * (breadth + GAP) + breadth / 2
  const wires = edges.map(([from, to]): Wire<Elbow> => {
    const start = layers[from]! * (depth + between) + depth
    return {
      from,
      to,
      route: {
        direction,
        start,
        end: start + between,
        across: [middleOf(from), middleOf(to)],
        lanes: [start + trunk],
      },
    }
  })

  return {
    width,
    height,
    boxes,
    wires,
    marks: drawLinks(links, wires),
    labels: wires.flatMap(({ route }, index) => {
      if (!labels[index]) return []
      const turned = route.start + trunk + TURN
      const { x, y } = pointIn(direction, (turned + route.end) / 2, route.across[1]!)
      const label = truncate(labels[index], isDown ? wide : route.end - turned - 8, measure)
      return [labelMark(x, y, label)]
    }),
  }
}

/** All links of a parent as one line, so that it is not darker where they share their way. */
function drawLinks(links: MetricLink[], wires: Wire<Elbow>[]): Mark[] {
  const all = wires.map(({ from, route }, index) => ({ from, route, kind: links[index]!.kind }))
  return [...group(all, ({ from }) => from).values()].flatMap((own): Mark[] => {
    const shared = own.some(({ kind }) => kind === 'component') ? 'component' : 'driver'
    const { start, across, direction } = own[0]!.route
    const isShared = ({ kind }: (typeof own)[number]) => kind === shared
    const lines = own.map((link) => {
      const line = { ...link.route, start: start + ARROW }
      return isShared(link) ? line : { ...line, end: turnEnd(link.route) }
    })
    const path = shared === 'driver' ? forkPath(lines) : lines.map(elbowPath).join('')
    const tip = pointIn(direction, start, across[0]!)
    return [
      lineMark(path, shared),
      ...own
        .filter((link) => !isShared(link))
        .map(({ route, kind }) =>
          lineMark(elbowPath({ ...route, ...straightFrom(turnEnd(route), route) }), kind),
        ),
      arrowMark(tip.x, tip.y, direction, true),
    ]
  })
}

/** Where a link has turned towards its child. */
const turnEnd = ({ lanes, across }: Elbow): number =>
  lanes[0]! + Math.min(TURN, Math.abs(across[1]! - across[0]!) / 2)

const straightFrom = (start: number, { across }: Elbow) => ({
  start,
  across: [across[1]!],
  lanes: [],
})

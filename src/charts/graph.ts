import type { Direction } from '../core/direction.ts'
import { type Active, arrowKeys, distanceTo } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import type { Highlight } from '../core/marks.ts'
import type { RouteShape } from '../core/route.ts'
import type { Drawing } from './plotted-chart.ts'

/** What the reader can be at: a node, or a link. */
export const NODES = 0
export const LINKS = 1

export type GraphSelection = { id: string } | { source: string; target: string }

/** A link on the screen, from the node where reading starts to the next one. */
export type Wire<Route> = { from: number; to: number; route: Route }

/** How far beside a thin link the pointer still finds it. */
const REACH = 6

export function selectFrom(
  nodes: { id: string }[],
  links: { source: number; target: number }[],
  { index, series }: Active,
): GraphSelection {
  if (series === NODES) return { id: nodes[index]!.id }
  const { source, target } = links[index]!
  return { source: nodes[source]!.id, target: nodes[target]!.id }
}

/** Pointer and keyboard in a graph: nodes first, then the links between them. */
export function readGraphDrawing<Route>(
  boxes: Rect[],
  layers: number[],
  wires: Wire<Route>[],
  shape: RouteShape<Route>,
  direction: Direction = 'right',
): Pick<Drawing, 'find' | 'move' | 'anchor' | 'highlight'> {
  const isDown = direction === 'down'
  const [back, on, previous, next] = arrowKeys(isDown)
  const middleOf = ({ x, y, width, height }: Rect) => (isDown ? x + width / 2 : y + height / 2)
  const nodeOrder = boxes
    .map((_, index) => index)
    .sort((a, b) => layers[a]! - layers[b]! || middleOf(boxes[a]!) - middleOf(boxes[b]!))
  const linkOrder = wires
    .map((_, index) => index)
    .sort((a, b) => {
      const [first, second] = [wires[a]!, wires[b]!]
      const [ends, others] = [shape.ends(first.route), shape.ends(second.route)]
      return (
        nodeOrder.indexOf(first.from) - nodeOrder.indexOf(second.from) ||
        ends[0] - others[0] ||
        ends[1] - others[1]
      )
    })

  const linkAt = (node: number, end: 'from' | 'to') => {
    const index = linkOrder.find((link) => wires[link]![end] === node)
    return index === undefined ? null : { index, series: LINKS }
  }
  const step = (
    order: number[],
    { index, series }: Active,
    by: number,
    isSame: (index: number) => boolean = () => true,
  ) => {
    const next = order[order.indexOf(index) + by]
    return next === undefined || !isSame(next) ? { index, series } : { index: next, series }
  }

  return {
    find(x, y) {
      const node = boxes.findIndex((box) => distanceTo(box, x, y) <= 2)
      if (node >= 0) return { index: node, series: NODES }
      let nearest = REACH
      let found: Active | null = null
      wires.forEach(({ route }, index) => {
        const distance = shape.distance(route, x, y)
        if (distance >= nearest) return
        nearest = distance
        found = { index, series: LINKS }
      })
      return found
    },
    /** Along the links, and across them between the nodes of a layer or the links. */
    move(active, key) {
      if (nodeOrder.length === 0) return null
      if (key === 'Home' || (key.startsWith('Arrow') && !active)) {
        return { index: nodeOrder[0]!, series: NODES }
      }
      if (key === 'End') return { index: nodeOrder.at(-1)!, series: NODES }
      if (!active) return null
      const { index, series } = active
      if (series === NODES) {
        const isInLayer = (other: number) => layers[other] === layers[index]
        if (key === on) return linkAt(index, 'from') ?? active
        if (key === back) return linkAt(index, 'to') ?? active
        if (key === previous) return step(nodeOrder, active, -1, isInLayer)
        return key === next ? step(nodeOrder, active, 1, isInLayer) : null
      }
      const { from, to } = wires[index]!
      if (key === on) return { index: to, series: NODES }
      if (key === back) return { index: from, series: NODES }
      if (key === previous) return step(linkOrder, active, -1)
      return key === next ? step(linkOrder, active, 1) : null
    },
    anchor({ index, series }) {
      if (series === LINKS) return shape.anchor(wires[index]!.route)
      const { x, y, width, height } = boxes[index]!
      return isDown ? { x: x + width / 2, y: y + height } : { x: x + width, y: y + height / 2 }
    },
    highlight({ index, series }) {
      const shown = wires.filter(({ from, to }, link) =>
        series === NODES ? from === index || to === index : link === index,
      )
      const lines = shown.map(({ route }): Highlight => ({
        kind: 'path',
        class: shape.class,
        d: shape.path(route),
      }))
      if (series !== NODES) return lines
      return [...lines, { kind: 'rect', class: 'tc-outline', ...boxes[index]!, rx: 2 }]
    },
  }
}

import type { Active } from '../core/geometry.ts'
import { distanceTo } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import type { Highlight } from '../core/marks.ts'
import { ribbonPath, type Route, routeAt } from '../core/route.ts'
import type { Drawing } from './plotted-chart.tsx'

/** What the reader can be at: a node, or a link. */
export const NODES = 0
export const LINKS = 1

export type GraphSelection = { id: string } | { source: string; target: string }

/** A link on the screen, from the node at its left to the one at its right. */
export type Wire = { left: number; right: number; route: Route }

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
export function readGraphDrawing(
  boxes: Rect[],
  layers: number[],
  wires: Wire[],
): Pick<Drawing, 'find' | 'move' | 'anchor' | 'highlight'> {
  const middle = ({ y, height }: Rect) => y + height / 2
  const nodeOrder = boxes
    .map((_, index) => index)
    .sort((a, b) => layers[a]! - layers[b]! || middle(boxes[a]!) - middle(boxes[b]!))
  const startOf = ({ route }: Wire) => route.y[0]!
  const linkOrder = wires
    .map((_, index) => index)
    .sort((a, b) => {
      const [first, second] = [wires[a]!, wires[b]!]
      return (
        nodeOrder.indexOf(first.left) - nodeOrder.indexOf(second.left) ||
        startOf(first) - startOf(second)
      )
    })

  const linkBeside = (node: number, side: 'left' | 'right') => {
    const index = linkOrder.find((link) => wires[link]![side] === node)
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
        const at = routeAt(route, x)
        if (at === null) return
        const distance = Math.abs(y - at) - route.width / 2
        if (distance >= nearest) return
        nearest = distance
        found = { index, series: LINKS }
      })
      return found
    },
    /** Sideways along the links, up and down between the nodes of a layer or the links. */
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
        if (key === 'ArrowRight') return linkBeside(index, 'left') ?? active
        if (key === 'ArrowLeft') return linkBeside(index, 'right') ?? active
        if (key === 'ArrowUp') return step(nodeOrder, active, -1, isInLayer)
        return key === 'ArrowDown' ? step(nodeOrder, active, 1, isInLayer) : null
      }
      const { left, right } = wires[index]!
      if (key === 'ArrowRight') return { index: right, series: NODES }
      if (key === 'ArrowLeft') return { index: left, series: NODES }
      if (key === 'ArrowUp') return step(linkOrder, active, -1)
      return key === 'ArrowDown' ? step(linkOrder, active, 1) : null
    },
    anchor({ index, series }) {
      if (series === NODES) {
        const box = boxes[index]!
        return { x: box.x + box.width, y: middle(box) }
      }
      const { route } = wires[index]!
      const x = (route.x[0]! + route.x.at(-1)!) / 2
      return { x, y: routeAt(route, x) ?? route.y[0]! }
    },
    highlight({ index, series }) {
      const shown = wires.filter((wire, link) =>
        series === NODES ? wire.left === index || wire.right === index : link === index,
      )
      const lines = shown.map(({ route }): Highlight => ({
        kind: 'path',
        class: 'tc-wire',
        d: ribbonPath({ ...route, width: Math.max(2, route.width) }),
      }))
      if (series !== NODES) return lines
      return [...lines, { kind: 'rect', class: 'tc-outline', ...boxes[index]!, rx: 2 }]
    },
  }
}

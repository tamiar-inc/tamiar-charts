import { group, max } from 'd3-array'
import { createFormatter, formatChange } from '../core/format.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import {
  assignLayers,
  countLayers,
  type Edge,
  layerLength,
  placeLayers,
  withoutCycles,
} from '../core/layers.ts'
import { colors, lineStyles, type Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import { listValues } from '../core/parts.ts'
import {
  linkedOnly,
  linkKinds,
  type MetricLink,
  type MetricNode,
  type MetricsOptions,
  readMetrics,
} from '../core/read-graph.ts'
import { linePath, type Route, routeAt } from '../core/route.ts'
import { type Card, drawCards } from '../view/cards.ts'
import { type GraphSelection, NODES, readGraphDrawing, selectFrom, type Wire } from './graph.ts'
import { type ChartModel, GROWING_HEIGHT, type Kind } from './plotted-chart.ts'

type MetricModel = ChartModel<GraphSelection> & {
  options: MetricsOptions
  layers: number[]
  /** The links as they are drawn, from left to right. */
  edges: Edge[]
}

export type MetricKind = Kind<MetricModel, GraphSelection>

const CARD = { width: 116, most: 184, height: 54 }
const GAP = 14
/** Room for a link that passes beside cards. */
const PASS = 6
const BETWEEN = 36
const MOST_BETWEEN = 128
const HEADER = 90
const ARROW = 6

/** Metrics as cards: a tree from its root, any other graph from cause to effect. */
export const metricKind = (type: 'tree' | 'graph'): MetricKind => ({
  type,
  height: GROWING_HEIGHT,
  drawCards,
  read(spec, { locale, text, loading }) {
    const { options: given, issues } = readMetrics(type, spec, loading)
    const options = loading ? { ...given, ...linkedOnly(given.nodes, given.links) } : given
    const { nodes, links } = options
    const edges = links.map(({ source, target }): Edge =>
      type === 'tree' ? [target, source] : [source, target],
    )
    const drawn = issues.length > 0 ? [] : withoutCycles(nodes.length, edges)
    const layers = issues.length > 0 ? [] : assignLayers(nodes.length, drawn)
    const kinds = linkKinds.filter((kind) => links.some((link) => link.kind === kind))
    const print = ({ value, format }: MetricNode): string =>
      value === undefined
        ? '–'
        : value === null
          ? text.noData
          : createFormatter(format, locale).full(value)
    const change = ({ value, previous, format }: MetricNode): string =>
      value == null || previous === null
        ? '–'
        : formatChange(value, previous, format, locale, text.points)
    const leaves = group(links, ({ source }) => source)
    const hasPrevious = nodes.some(({ previous }) => previous !== null)
    const hasStatus = nodes.some(({ status }) => status)
    const isDescribed = nodes.some(({ description }) => description)
    const compareLabel = options.compareLabel ?? text.previous

    const model: MetricModel = {
      options,
      layers,
      edges: drawn,
      frame: options.frame,
      empty: nodes.length === 0,
      height: lengthOf(layers, drawn) + HEADER,
      legend: kinds.map((kind) => ({
        name: text.linkKinds[kind],
        swatch: { kind, color: 'currentColor', slot: 1 },
        passive: true,
      })),
      showLegend: options.legend ?? kinds.length > 1,
      notes: [],
      summary: listValues(
        nodes.map((node) => ({
          label: node.label,
          value: [
            node.value === undefined ? '' : print(node),
            node.status && text.statuses[node.status],
          ]
            .filter(Boolean)
            .join(' '),
        })),
        text,
      ),
      table: () => ({
        columns: [
          '',
          text.value,
          ...(hasPrevious ? [compareLabel, text.change] : []),
          ...(hasStatus ? [text.status] : []),
          text.next,
          ...(isDescribed ? [text.description] : []),
        ],
        rows: nodes.map((node, index) => [
          node.label,
          print(node),
          ...(hasPrevious
            ? [print({ ...node, value: node.previous ?? undefined }), change(node)]
            : []),
          ...(hasStatus ? [node.status ? text.statuses[node.status] : '–'] : []),
          (leaves.get(index) ?? [])
            .map(({ kind, target, label }) =>
              [text.linkTo(kind, nodes[target]!.label), label && `(${label})`]
                .filter(Boolean)
                .join(' '),
            )
            .join('; ') || '–',
          ...(isDescribed ? [node.description ?? '–'] : []),
        ]),
      }),
      describe({ index, series }) {
        if (series === NODES) {
          const node = nodes[index]
          if (!node) return null
          const { label, value, previous, status, description } = node
          return {
            title: label,
            rows: [
              ...(value === undefined ? [] : [{ name: text.value, value: print(node) }]),
              ...(previous === null
                ? []
                : [
                    {
                      name: compareLabel,
                      value: print({ ...node, value: previous }),
                      ...(value != null && { change: change(node) }),
                    },
                  ]),
              ...(status ? [{ name: text.status, value: text.statuses[status] }] : []),
            ],
            ...(description && { more: description }),
          }
        }
        const link = links[index]
        if (!link) return null
        const [source, target] = [nodes[link.source]!, nodes[link.target]!]
        return {
          title: source.label,
          rows: [{ name: text.linkTo(link.kind, target.label), value: link.label ?? '' }],
        }
      },
      select: (active) => selectFrom(nodes, links, active),
    }
    return { model, issues }
  },

  layout({ options, layers, edges }, size, measure, { locale, text }) {
    const { nodes, links } = options
    const count = countLayers(layers)
    const labels = links.map(({ label = '' }) => label)
    const widest = max(labels, measure) ?? 0
    const least = Math.min(MOST_BETWEEN, Math.max(BETWEEN, widest && widest + 2 * ARROW + 12))
    const wide = Math.max(
      CARD.width,
      Math.min(CARD.most, (size.width - (count - 1) * least) / count),
    )
    const between =
      count > 1
        ? Math.min(MOST_BETWEEN, Math.max(least, (size.width - count * wide) / (count - 1)))
        : 0
    const total = count * wide + (count - 1) * between
    const width = Math.max(size.width, Math.ceil(total))
    const height = Math.max(size.height, lengthOf(layers, edges))
    const { centers, ways } = placeLayers({
      layers,
      edges,
      sizes: nodes.map(() => CARD.height),
      edgeSizes: links.map(() => PASS),
      gap: GAP,
      length: height,
    })
    const columnOf = (layer: number) => layer * (wide + between)
    const boxes = nodes.map((_, index): Rect => ({
      x: columnOf(layers[index]!),
      y: centers[index]! - CARD.height / 2,
      width: wide,
      height: CARD.height,
    }))
    const wires = connect(edges, boxes, layers, ways, columnOf, wide)
    const shown = placeLabels(wires, labels, between, measure)
    return {
      width,
      height,
      marks: [
        ...wires.flatMap(({ route }, index) =>
          linkMarks(links[index]!, route, edges[index]![0] === links[index]!.target),
        ),
        // No line runs through a label, or its sign would look like one.
        ...shown.map(({ x, y, label }): Mark => {
          const size = measure(label) + 8
          return {
            kind: 'box',
            x: x - size / 2,
            y: y - 12,
            width: size,
            height: 16,
            fill: colors.background,
          }
        }),
      ],
      cards: nodes.map((node, index) =>
        cardOf(node, boxes[index]!, locale, text.noData, text.points),
      ),
      labels: shown,
      ...readGraphDrawing(boxes, layers, wires),
    }
  },
})

const lengthOf = (layers: number[], edges: Edge[]): number =>
  layerLength({
    layers,
    edges,
    sizes: layers.map(() => CARD.height),
    edgeSizes: edges.map(() => PASS),
    gap: GAP,
  })

function cardOf(
  { label, value, previous, format, status }: MetricNode,
  box: Rect,
  locale: string,
  noData: string,
  points: string,
): Card {
  if (value === undefined) return { ...box, label, status }
  if (value === null) return { ...box, label, status, value: noData, quiet: true }
  return {
    ...box,
    label,
    status,
    value: createFormatter(format, locale).short(value),
    ...(previous !== null && {
      change: { value, previous, text: formatChange(value, previous, format, locale, points) },
    }),
  }
}

/** Links meet a card one below the other, in the order of what is at their other end. */
function connect(
  edges: Edge[],
  boxes: Rect[],
  layers: number[],
  ways: number[][],
  columnOf: (layer: number) => number,
  wide: number,
): Wire[] {
  const middle = (node: number) => boxes[node]!.y + CARD.height / 2
  const all = edges.map((_, index) => index)
  const ports = (end: 0 | 1): number[] => {
    const placed: number[] = []
    boxes.forEach((_, node) => {
      const toward = (link: number) =>
        ways[link]!.at(end === 0 ? 0 : -1) ?? middle(edges[link]![end === 0 ? 1 : 0])
      const own = all
        .filter((link) => edges[link]![end] === node)
        .sort((a, b) => toward(a) - toward(b))
      const step = Math.min(14, (CARD.height - 16) / Math.max(1, own.length - 1))
      own.forEach((link, index) => {
        placed[link] = middle(node) + (index - (own.length - 1) / 2) * step
      })
    })
    return placed
  }
  const [starts, ends] = [ports(0), ports(1)]
  return edges.map(([from, to], link) => {
    const passed = ways[link]!.map((y, index) => ({ y, x: columnOf(layers[from]! + 1 + index) }))
    return {
      left: from,
      right: to,
      route: {
        x: [boxes[from]!.x + wide, ...passed.flatMap(({ x }) => [x, x + wide]), boxes[to]!.x],
        y: [starts[link]!, ...passed.flatMap(({ y }) => [y, y]), ends[link]!],
        width: 0,
      },
    }
  })
}

/** A line that ends in an arrow at its target. */
function linkMarks({ kind }: MetricLink, route: Route, isBack: boolean): Mark[] {
  const x = [...route.x]
  const end = isBack ? 0 : x.length - 1
  const tip = x[end]!
  const direction = isBack ? -1 : 1
  x[end] = tip - direction * ARROW
  const place = { kind: 'path' as const, x: 0, y: 0 }
  return [
    { ...place, path: linePath({ ...route, x }), stroke: colors.axis, ...lineStyles[kind] },
    {
      ...place,
      x: tip,
      y: route.y[end]!,
      path: `M0 0L${-direction * ARROW} ${-ARROW / 2}V${ARROW / 2}Z`,
      fill: colors.axis,
    },
  ]
}

/** Where along a gap a label may stand, the best place first. */
const PLACES = [1 / 2, 1 / 3, 2 / 3, 1 / 5, 4 / 5]

/** Each in a gap of its link, where no other stands; the tooltip has them all. */
function placeLabels(
  wires: Wire[],
  labels: string[],
  between: number,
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
    const label = truncate(labels[index], between - 2 * ARROW, measure)
    const width = measure(label)
    const reach = Math.max(0, between / 2 - ARROW - width / 2)
    // The stops of a route come in pairs: the two ends of each gap.
    const gaps = route.x.filter((_, stop) => stop % 2 === 0)
    const places = gaps.flatMap((start) =>
      PLACES.map((share) => {
        const middle = start + between / 2
        const wanted = start + share * between
        const x = Math.min(middle + reach, Math.max(middle - reach, wanted))
        return { x, y: routeAt(route, x)! }
      }),
    )
    const found = places
      .map(({ x, y }) => ({ x, y, box: { x: x - width / 2, y: y - 7, width, height: 14 } }))
      .find(({ box }) => isFree(box))
    if (!found) return []
    taken.push(found.box)
    return [{ x: found.x, y: found.y + 4, anchor: 'middle', label, quiet: true }]
  })
}

import { group } from 'd3-array'
import { createFormatter, formatChange } from '../core/format.ts'
import { elbows } from '../core/elbow.ts'
import type { Rect } from '../core/layout.ts'
import { assignLayers, type Edge, withoutCycles } from '../core/layers.ts'
import { colors, CUT_OUT, type Mark } from '../core/marks.ts'
import { listValues } from '../core/parts.ts'
import { linkedOnly, linkKinds, type MetricNode, readMetrics } from '../core/read-graph.ts'
import { type Card, drawCards } from '../view/cards.ts'
import { arrangeGraph, graphHeight } from './arrange-graph.ts'
import { arrangeTree, treeHeight } from './arrange-tree.ts'
import { type GraphSelection, NODES, readGraphDrawing, selectFrom } from './graph.ts'
import type { Metrics } from './metric-links.ts'
import { type ChartModel, GROWING_HEIGHT, type Kind } from './plotted-chart.ts'

type MetricModel = ChartModel<GraphSelection> & Metrics

export type MetricKind = Kind<MetricModel, GraphSelection>

/** Height of a title and a legend. */
const HEADER = 90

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
    const heightOf = type === 'tree' ? treeHeight : graphHeight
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
      height: heightOf({ options, layers, edges: drawn }) + HEADER,
      legend: kinds.map((kind) => ({
        name: text.linkKinds[kind],
        swatch: { kind, color: colors.muted, slot: 1 },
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
    const { nodes, direction } = options
    const arrange = type === 'tree' ? arrangeTree : arrangeGraph
    const { boxes, wires, marks, labels, width, height } = arrange(
      { options, layers, edges },
      size,
      measure,
    )
    return {
      width,
      height,
      marks: [
        ...marks,
        // No line runs through a label, or its sign would look like one.
        ...labels.map(({ x, y, label }): Mark => {
          const size = measure(label) + 8
          return { kind: 'box', x: x - size / 2, y: y - 12, width: size, height: 16, fill: CUT_OUT }
        }),
      ],
      cards: nodes.map((node, index) =>
        cardOf(node, boxes[index]!, locale, text.noData, text.points),
      ),
      labels,
      ...readGraphDrawing(boxes, layers, wires, elbows, direction),
    }
  },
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

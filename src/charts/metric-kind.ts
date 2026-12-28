import { group } from 'd3-array'
import { createFormatter, formatChange } from '../core/format.ts'
import { elbows } from '../core/elbow.ts'
import { assignLayers, type Edge, withoutCycles } from '../core/layers.ts'
import { colors, CUT_OUT, type Mark } from '../core/marks.ts'
import { listValues } from '../core/parts.ts'
import type { Props, Read } from '../core/read.ts'
import { linkedOnly, linkKinds, type MetricNode, type MetricsOptions } from '../core/read-graph.ts'
import { type GraphSelection, NODES, readGraphDrawing, selectFrom } from './graph.ts'
import type { Arrange, MetricCard, Metrics } from './metric-links.ts'
import { type ChartModel, type Context, GROWING_HEIGHT, type Kind } from './plotted-chart.ts'

export type MetricModel = ChartModel<GraphSelection> & Metrics

export type MetricKind = Kind<MetricModel, GraphSelection>

/** Height of a title and a legend. */
const HEADER = 90

type MetricDesign = Pick<MetricKind, 'type' | 'drawCards'> & {
  readProps: (props: Props, loading: boolean) => Read<MetricsOptions>
  /** Reading starts at the whole instead of the causes, against the links. */
  isFromRoot: boolean
  /** The least height that the cards need. */
  heightOf: (metrics: Metrics) => number
  arrange: Arrange
}

/** Metrics as cards with links between them. */
export const metricKind = ({
  type,
  drawCards,
  readProps,
  isFromRoot,
  heightOf,
  arrange,
}: MetricDesign): MetricKind => ({
  type,
  height: GROWING_HEIGHT,
  drawCards,
  read(spec, context) {
    const { locale, text, loading } = context
    const { options: given, issues } = readProps(spec, loading)
    const options = loading ? { ...given, ...linkedOnly(given.nodes, given.links) } : given
    const { nodes, links } = options
    const edges = links.map(({ source, target }): Edge =>
      isFromRoot ? [target, source] : [source, target],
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
    const hasSublabel = nodes.some(({ sublabel }) => sublabel)
    const isDescribed = nodes.some(({ description }) => description)
    const compareLabel = options.compareLabel ?? text.previous

    const metrics: Metrics = {
      options,
      layers,
      edges: drawn,
      cards: nodes.map((node) => cardOf(node, context)),
    }
    const model: MetricModel = {
      ...metrics,
      frame: options.frame,
      empty: nodes.length === 0,
      height: heightOf(metrics) + HEADER,
      legend: kinds.map((kind) => ({
        name: text.linkKinds[kind],
        swatch: { kind, color: colors.muted, slot: 1 },
        passive: true,
      })),
      showLegend: options.legend ?? kinds.length > 1,
      notes: [],
      summary: listValues(
        nodes.map((node) => ({
          label: node.sublabel ? `${node.label} (${node.sublabel})` : node.label,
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
          ...(hasSublabel ? [text.sublabel] : []),
          text.value,
          ...(hasPrevious ? [compareLabel, text.change] : []),
          ...(hasStatus ? [text.status] : []),
          text.next,
          ...(isDescribed ? [text.description] : []),
        ],
        rows: nodes.map((node, index) => [
          node.label,
          ...(hasSublabel ? [node.sublabel ?? '–'] : []),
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
          const { label, sublabel, value, previous, status, description } = node
          return {
            title: label,
            ...(sublabel && { note: sublabel }),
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

  layout(model, size, measure) {
    const { boxes, wires, marks, labels, ...rest } = arrange(model, size, measure)
    return {
      marks: [
        ...marks,
        // No line runs through a label, or its sign would look like one.
        ...labels.map(({ x, y, label }): Mark => {
          const size = measure(label) + 8
          return { kind: 'box', x: x - size / 2, y: y - 12, width: size, height: 16, fill: CUT_OUT }
        }),
      ],
      cards: model.cards.map((card, index) => ({ ...card, ...boxes[index]! })),
      labels,
      ...readGraphDrawing(boxes, model.layers, wires, elbows, model.options.direction),
      ...rest,
    }
  },
})

function cardOf(
  { label, sublabel, value, previous, format, status }: MetricNode,
  { locale, text }: Context,
): MetricCard {
  const named = { label, sublabel, status }
  if (value === undefined) return named
  if (value === null) return { ...named, value: text.noData, quiet: true }
  return {
    ...named,
    value: createFormatter(format, locale).short(value),
    ...(previous !== null && {
      change: { value, previous, text: formatChange(value, previous, format, locale, text.points) },
    }),
  }
}

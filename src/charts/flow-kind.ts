import { group, max, min, sum } from 'd3-array'
import { createFormatter, type Formatter, formatShare } from '../core/format.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { assignLayers, countLayers, type Edge, layerLength, placeLayers } from '../core/layers.ts'
import type { Mark } from '../core/marks.ts'
import { type Measure, truncate } from '../core/measure.ts'
import { listValues } from '../core/parts.ts'
import {
  countFlows,
  type FlowNode,
  type FlowOptions,
  linkedOnly,
  readFlow,
} from '../core/read-graph.ts'
import { curves, ribbonPath, type Route } from '../core/route.ts'
import { type Card, drawCards } from '../view/cards.ts'
import { type GraphSelection, NODES, readGraphDrawing, selectFrom, type Wire } from './graph.ts'
import {
  type ChartModel,
  DEFAULT_HEIGHT,
  GROWING_HEIGHT,
  type Drawing,
  type Kind,
} from './plotted-chart.ts'

/** A node with as many people as given, or else as the links bring or take. */
type Stop = Omit<FlowNode, 'value' | 'stopped'> & {
  value: number | null
  /** Whether no link can come that changes the value. */
  isFinal: boolean
  stopped: number
}

type FlowModel = ChartModel<GraphSelection> & {
  options: FlowOptions
  nodes: Stop[]
  layers: number[]
  format: Formatter
  /** What a step says of the first one; null for all other nodes. */
  conversion: (node: Stop) => string | null
}

export type FlowKind = Kind<FlowModel, GraphSelection>

type FlowType = 'sankey' | 'funnel-flow'

/** How the nodes of a type look. */
type Look = {
  /** Space of a node across its layer, besides what its value takes. */
  gap: number
  /** Size of every node; without it, nodes are as high as their value. */
  card?: { width: number; most: number; height: number }
}

const looks: Record<FlowType, Look> = {
  sankey: { gap: 18 },
  'funnel-flow': { gap: 14, card: { width: 108, most: 168, height: 48 } },
}

const BAR = 10
/** The least room for a layer with names beside the bars. */
const MIN_LAYER = 80
/** The least room for the links between two cards. */
const MIN_BETWEEN = 36
const STUB = 8
/** Height of a title and a legend. */
const HEADER = 64
const CARDS_HEADER = 90
const COLOR = 'var(--tc-c1)'
const OTHER = 'var(--tc-c-other)'

/** People who move from node to node; links and stops are as wide as they are many. */
export const flowKind = (type: FlowType): FlowKind => ({
  type,
  height: looks[type].card ? GROWING_HEIGHT : DEFAULT_HEIGHT,
  drawCards,
  read(spec, { locale, text, loading }) {
    const { options: given, issues } = readFlow(spec, loading)
    const options = loading ? { ...given, ...linkedOnly(given.nodes, given.links) } : given
    const { links } = options
    const flows = countFlows(options)
    const nodes = options.nodes.map((node, index): Stop => {
      const flow = flows[index]
      const { value = flow ? Math.max(flow.come, flow.go) : null, stopped = 0 } = node
      return { ...node, value, stopped, isFinal: node.value != null || !loading }
    })
    const format = createFormatter(options.format, locale)
    const steps = nodes.filter(({ step }) => step !== null).sort((a, b) => a.step! - b.step!)
    // A step stands after the one before it, also where no link says so.
    const order = steps
      .slice(1)
      .map((step, index): Edge => [nodes.indexOf(steps[index]!), nodes.indexOf(step)])
    const layers =
      issues.length > 0 ? [] : assignLayers(nodes.length, [...edgesOf(options), ...order])
    const print = ({ value, isFinal }: Stop) =>
      value === null || !isFinal ? '–' : format.full(value)
    const share = (value: number | null, whole: number | null) =>
      value !== null && whole ? formatShare(value, whole, locale) : '–'
    const conversion = (node: Stop) =>
      node.step === null || node.step === 1 || !steps[0] ? null : share(node.value, steps[0].value)
    const from = group(links, ({ source }) => source)
    const hasStops = nodes.some(({ stopped }) => stopped > 0)
    const hasSteps = steps.length > 0
    const { gap, card } = looks[type]
    const request = { layers, edges: edgesOf(options), gap }
    const needed = card
      ? layerLength({ ...request, ...cardSizes(card.height, nodes, links) }) + CARDS_HEADER
      : layerLength({ ...request, sizes: nodes.map(() => 8), edgeSizes: links.map(() => 2) }) +
        HEADER

    const model: FlowModel = {
      options,
      nodes,
      layers,
      format,
      conversion,
      frame: options.frame,
      empty: nodes.length === 0,
      height: needed,
      legend: hasStops
        ? [{ name: text.stopped, swatch: { kind: 'fill', color: OTHER, slot: 1 }, passive: true }]
        : [],
      showLegend: hasStops,
      notes: [],
      summary: listValues(
        nodes
          .toSorted((a, b) => (a.step ?? 1e9) - (b.step ?? 1e9) || (b.value ?? 0) - (a.value ?? 0))
          .map((node) => ({ label: node.label, value: print(node) })),
        text,
      ),
      table: () => ({
        columns: [
          '',
          ...(hasSteps ? [text.step] : []),
          text.value,
          ...(hasSteps ? [text.ofFirstStep] : []),
          text.next,
        ],
        rows: nodes.map((node, index) => {
          const { label, step, stopped } = node
          const next = (from.get(index) ?? []).map(
            ({ target, value }) => `${nodes[target]!.label} ${format.full(value)}`,
          )
          if (stopped > 0) next.push(`${text.stopped} ${format.full(stopped)}`)
          return [
            label,
            ...(hasSteps ? [step === null ? '–' : String(step)] : []),
            print(node),
            ...(hasSteps ? [conversion(node) ?? '–'] : []),
            next.join('; ') || '–',
          ]
        }),
      }),
      describe({ index, series }) {
        if (series === NODES) {
          const node = nodes[index]
          if (!node) return null
          const { label, value, stopped, step } = node
          const before = step === null ? undefined : steps[step - 2]
          return {
            title: label,
            ...(step !== null && { note: `${text.step} ${step}` }),
            rows: [
              { name: text.value, value: print(node) },
              ...(before
                ? [
                    { name: text.ofFirstStep, value: conversion(node)! },
                    { name: text.ofPreviousStep, value: share(value, before.value) },
                  ]
                : []),
              ...(stopped > 0
                ? [
                    {
                      name: text.stopped,
                      value: format.full(stopped),
                      change: share(stopped, value),
                    },
                  ]
                : []),
            ],
          }
        }
        const link = links[index]
        if (!link) return null
        const [source, target] = [nodes[link.source]!, nodes[link.target]!]
        return {
          title: `${source.label} → ${target.label}`,
          rows: [
            {
              name: text.value,
              value: format.full(link.value),
              change: text.shareOf(share(link.value, source.value), source.label),
            },
          ],
        }
      },
      select: (active) => selectFrom(nodes, links, active),
    }
    return { model, issues }
  },

  layout({ options, nodes, layers, format, conversion }, size, measure) {
    const { links } = options
    const values = nodes.map(({ value }) => value ?? 0)
    const { gap, card } = looks[type]
    const count = countLayers(layers)
    const labels = nodes.map(({ label, value, isFinal }) => ({
      label,
      value: value === null ? '–' : isFinal ? format.short(value) : '',
    }))
    const columns = card
      ? placeCards(count, size.width, card)
      : placeBars(count, size.width, max(labels, (own) => measure(nameOf(own))) ?? 0)

    const request = { layers, edges: edgesOf(options), gap }
    const thin = { sizes: nodes.map(() => 2), edgeSizes: links.map(() => 1) }
    const own = card && cardSizes(card.height, nodes, links)
    const height = Math.max(size.height, Math.ceil(layerLength({ ...request, ...(own ?? thin) })))
    const scale = own?.scale ?? scaleFor(request, values, links, height)
    const sizes = own?.sizes ?? values.map((value) => value * scale)
    const edgeSizes = links.map(({ value }) => value * scale)
    const { centers, ways } = placeLayers({ ...request, sizes, edgeSizes, length: height })
    const boxes = nodes.map((_, index): Rect => ({
      x: columns.at[layers[index]!]!,
      y: centers[index]! - sizes[index]! / 2,
      width: columns.size,
      height: sizes[index]!,
    }))
    const { wires, stubs } = connect({
      nodes,
      links,
      boxes,
      layers,
      ways,
      edgeSizes,
      scale,
      columns,
      isCard: !!card,
    })

    const isOther = (index: number) => nodes[index]!.other
    const marks: Mark[] = [
      ...wires.map(({ from, to, route }): Mark => ({
        kind: 'path',
        path: ribbonPath({ ...route, width: Math.max(0.75, route.width) }),
        x: 0,
        y: 0,
        fill: isOther(from) || isOther(to) ? OTHER : COLOR,
        opacity: 0.3,
      })),
      ...stubs.map((box): Mark => ({ kind: 'box', ...box, fill: OTHER, opacity: 0.6 })),
      ...(card
        ? []
        : boxes.map((box, index): Mark => ({
            kind: 'box',
            ...box,
            // A value is never invisible.
            height: Math.max(1, box.height),
            fill: isOther(index) ? OTHER : COLOR,
          }))),
    ]
    const shared = { width: columns.width, height, marks }
    const reading = readGraphDrawing(boxes, layers, wires, curves)
    if (!card) {
      return {
        ...shared,
        ...reading,
        labels: labels.map((own, index) => {
          const x = boxes[index]!.x + BAR + (nodes[index]!.stopped > 0 ? STUB : 0) + 6
          const end = columns.at[layers[index]! + 1] ?? columns.width + 6
          const label = nameOf(own, end - x - 6, measure)
          return { x, y: centers[index]! + 4, anchor: 'start', label } satisfies DataLabelMark
        }),
      } satisfies Drawing
    }
    return {
      ...shared,
      ...reading,
      cards: nodes.map((node, index): Card => ({
        ...boxes[index]!,
        label: node.label,
        value: labels[index]!.value,
        note: conversion(node) ?? undefined,
        badge: node.step === null ? undefined : String(node.step),
        quiet: node.step === null,
      })),
    }
  },
})

const edgesOf = ({ links }: FlowOptions): Edge[] =>
  links.map(({ source, target }) => [source, target])

/** Cards are equally high, whatever their value; the links between them are not. */
function cardSizes(height: number, nodes: Stop[], links: FlowOptions['links']) {
  const most = max(nodes, ({ value }) => value) ?? 0
  const scale = most > 0 ? (height - 8) / most : 0
  return {
    scale,
    sizes: nodes.map(() => height),
    edgeSizes: links.map(({ value }) => value * scale),
  }
}

type Name = { label: string; value: string }

/** Without room for both, the name matters more; the tooltip has the value too. */
function nameOf({ label, value }: Name, room = Infinity, measure?: Measure): string {
  const full = `${label} ${value}`.trim()
  return !measure || measure(full) <= room ? full : truncate(label, room, measure)
}

type Columns = { at: number[]; size: number; width: number }

function placeCards(
  count: number,
  width: number,
  { width: least, most }: { width: number; most: number },
): Columns {
  const between = Math.max(
    MIN_BETWEEN,
    Math.min(96, (width - count * most) / Math.max(1, count - 1)),
  )
  const size = Math.max(least, Math.min(most, (width - (count - 1) * between) / count))
  // What is left goes to the links.
  const step = Math.max(size + between, count > 1 ? (width - size) / (count - 1) : 0)
  return {
    at: Array.from({ length: count }, (_, layer) => layer * step),
    size,
    width: Math.max(width, (count - 1) * step + size),
  }
}

/** The last bars have their names beside them too. */
function placeBars(count: number, width: number, longest: number): Columns {
  const total = Math.max(width, count * MIN_LAYER)
  const last = Math.min(longest + BAR + 6 + STUB, total / count)
  const step = count > 1 ? (total - last) / (count - 1) : 0
  return {
    at: Array.from({ length: count }, (_, layer) => layer * step),
    size: BAR,
    width: total,
  }
}

/** Pixels per person, so that the fullest layer fits. */
function scaleFor(
  { layers, edges, gap }: { layers: number[]; edges: Edge[]; gap: number },
  people: number[],
  links: FlowOptions['links'],
  length: number,
): number {
  const values = Array.from({ length: countLayers(layers) }, () => 0)
  const counts = [...values]
  const add = (layer: number, value: number) => {
    values[layer]! += value
    counts[layer]!++
  }
  people.forEach((value, index) => add(layers[index]!, value))
  edges.forEach(([from, to], index) => {
    for (let layer = layers[from]! + 1; layer < layers[to]!; layer++)
      add(layer, links[index]!.value)
  })
  const scales = values.flatMap((value, layer) =>
    value > 0 ? [(length - (counts[layer]! - 1) * gap) / value] : [],
  )
  return Math.max(0, min(scales) ?? 0)
}

/** Where links leave and reach their nodes, in the order of what is at their other end. */
function connect({
  nodes,
  links,
  boxes,
  layers,
  ways,
  edgeSizes,
  scale,
  columns,
  isCard,
}: {
  nodes: Stop[]
  links: FlowOptions['links']
  boxes: Rect[]
  layers: number[]
  ways: number[][]
  edgeSizes: number[]
  scale: number
  columns: Columns
  isCard: boolean
}): { wires: Wire<Route>[]; stubs: Rect[] } {
  const middle = (node: number) => boxes[node]!.y + boxes[node]!.height / 2
  const starts: number[] = []
  const ends: number[] = []
  const stubs: Rect[] = []
  const stack = (own: number[], start: number, placed: number[]) => {
    let at = start
    for (const link of own) {
      placed[link] = at + edgeSizes[link]! / 2
      at += edgeSizes[link]!
    }
    return at
  }
  const all = links.map((_, index) => index)
  nodes.forEach(({ stopped }, node) => {
    const outgoing = all
      .filter((link) => links[link]!.source === node)
      .sort(
        (a, b) =>
          (ways[a]![0] ?? middle(links[a]!.target)) - (ways[b]![0] ?? middle(links[b]!.target)),
      )
    const incoming = all
      .filter((link) => links[link]!.target === node)
      .sort(
        (a, b) =>
          (ways[a]!.at(-1) ?? middle(links[a]!.source)) -
          (ways[b]!.at(-1) ?? middle(links[b]!.source)),
      )
    const total = (own: number[]) => sum(own, (link) => edgeSizes[link]!)
    const box = boxes[node]!
    // Cards have room to spare, bars are as high as their value.
    const top = (size: number) => (isCard ? middle(node) - size / 2 : box.y)
    const stop = stopped * scale
    const end = stack(outgoing, top(total(outgoing) + stop), starts)
    stack(incoming, top(total(incoming)), ends)
    if (stop > 0)
      stubs.push({ x: box.x + box.width, y: end, width: STUB, height: Math.max(1, stop) })
  })
  const wires = links.map(({ source, target }, link): Wire<Route> => {
    const passed = ways[link]!.map((y, index) => ({
      y,
      x: columns.at[layers[source]! + 1 + index]!,
    }))
    return {
      from: source,
      to: target,
      route: {
        x: [
          boxes[source]!.x + columns.size,
          ...passed.flatMap(({ x }) => [x, x + columns.size]),
          boxes[target]!.x,
        ],
        y: [starts[link]!, ...passed.flatMap(({ y }) => [y, y]), ends[link]!],
        width: edgeSizes[link]!,
      },
    }
  })
  return { wires, stubs }
}

import { group, rollup, sum } from 'd3-array'
import type { ValueFormat } from './format.ts'
import type { Report } from './issue.ts'
import { type Edge, findCycle, findWay, listNext } from './layers.ts'
import {
  createReader,
  type FrameOptions,
  type Props,
  type Read,
  readDirection,
  type Reader,
  show,
  type Value,
} from './read.ts'
import type { Direction } from './direction.ts'

export type GraphNode = {
  id: string
  label: string
  /** Null where it is known to have none, undefined where nobody said. */
  value?: Value
}

export type GraphLink = {
  /** Places in the list of nodes. */
  source: number
  target: number
}

type Found<Node, Link> = { nodes: Node[]; links: Link[] }

const EXACT = 1 + 1e-9

/** Nodes with an id, and the links between them that name two nodes. */
function readGraph<Node extends object, Link extends object>(
  read: Reader,
  props: Props,
  linkShape: string,
  readNode: (item: Record<string, unknown>, path: string) => Node,
  readLink: (item: Record<string, unknown>, path: string) => Link | null,
): Found<Node & GraphNode, Link & GraphLink> {
  const places = new Map<string, number>()
  const nodes = read.items(props.nodes, 'nodes', '{id, label}').flatMap((found) => {
    const { item, path } = found
    const id = read.name(found, 'id', places, 'Give every node an id, as a string.')
    const { label } = item
    if (label != null && typeof label !== 'string') {
      read.report(`${path}.label`, `${path}.label is ${show(label)}`, 'Use a string.')
    }
    const name = typeof label === 'string' && label ? label : id
    const value =
      item.value === undefined
        ? undefined
        : read.number(item.value, `${path}.value`, 'Use a finite number, or leave it out.')
    const node = { id, label: name, value, ...readNode(item, path) }
    if (id === '' || places.has(id)) return []
    places.set(id, places.size)
    return [node]
  })

  const taken = new Set<string>()
  const links = read.items(props.links, 'links', linkShape).flatMap(({ item, path }) => {
    const [source, target] = (['source', 'target'] as const).map((key) => {
      const place = typeof item[key] === 'string' ? places.get(item[key]) : undefined
      if (place === undefined) {
        const how =
          item[key] == null || typeof item[key] === 'string' ? read.reportMissing : read.report
        how(`${path}.${key}`, `${path}.${key} is ${show(item[key])}`, 'Use the id of a node.')
      }
      return place
    })
    const rest = readLink(item, path)
    if (source === undefined || target === undefined || !rest) return []
    if (source === target) {
      read.report(path, `${path} goes from ${show(item.source)} to itself`, 'Link two nodes.')
      return []
    }
    const key = `${source} ${target}`
    if (taken.has(key)) {
      read.report(path, `${path} is there twice`, 'Give one link from a node to another.')
      return []
    }
    taken.add(key)
    return [{ ...rest, source, target }]
  })
  return { nodes, links }
}

function checkCycle(nodes: GraphNode[], links: GraphLink[], report: Report, fix: string): void {
  const cycle = findCycle(
    nodes.length,
    links.map(({ source, target }) => [source, target]),
  )
  if (!cycle) return
  const ids = [...cycle, cycle[0]!].map((index) => show(nodes[index]!.id))
  report('links', `The links go in a circle: ${ids.join(' → ')}`, fix)
}

/**
 * Without the nodes that no link names yet. While a spec arrives, these would have no place and
 * move about as links come.
 */
export function linkedOnly<Node extends GraphNode, Link extends GraphLink>(
  nodes: Node[],
  links: Link[],
): Found<Node, Link> {
  const linked = new Set(links.flatMap(({ source, target }) => [source, target]))
  const kept = nodes.flatMap((_, index) => (linked.has(index) ? [index] : []))
  const places = new Map(kept.map((index, place) => [index, place]))
  return {
    nodes: kept.map((index) => nodes[index]!),
    links: links.map((link) => ({
      ...link,
      source: places.get(link.source)!,
      target: places.get(link.target)!,
    })),
  }
}

export type FlowNode = GraphNode & {
  /** How many people went nowhere from here. */
  stopped?: number
  /** Collects what is not listed on its own. */
  other: boolean
  /** Which step of a funnel it is, from 1. */
  step: number | null
}
export type FlowLink = GraphLink & { value: number }

export type FlowOptions = {
  frame: FrameOptions
  format: ValueFormat
  nodes: FlowNode[]
  links: FlowLink[]
}

/** How many people come to each node by links, and go on or stop there; null without a link. */
export function countFlows({ nodes, links }: Pick<FlowOptions, 'nodes' | 'links'>) {
  const into = rollup(links, countPeople, ({ target }) => target)
  const from = rollup(links, countPeople, ({ source }) => source)
  return nodes.map(({ stopped }, index) => {
    const [come, go] = [into.get(index), from.get(index)]
    const isKnown = come !== undefined || go !== undefined || stopped !== undefined
    return isKnown ? { come: come ?? 0, go: (go ?? 0) + (stopped ?? 0) } : null
  })
}

const countPeople = (links: FlowLink[]): number => sum(links, ({ value }) => value)

export function readFlow(props: Props, loading = false): Read<FlowOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read
  const count = (value: unknown, path: string, isNeeded = false): Value => {
    const fix = 'Give a number, 0 or more.'
    const found = read.number(value, path, fix)
    if (found === null && isNeeded) reportMissing(path, `${path} is missing`, fix)
    if (found !== null && found < 0) report(path, `${path} is ${found}`, fix)
    return found !== null && found >= 0 ? found : null
  }
  const { nodes, links } = readGraph(
    read,
    props,
    '{source, target, value}',
    (item, path) => {
      const stopped = count(item.stopped, `${path}.stopped`)
      if (typeof item.value === 'number') count(item.value, `${path}.value`)
      return {
        ...(stopped !== null && { stopped }),
        other: read.flag(item.other, `${path}.other`) === true,
        step: readStep(item.step, `${path}.step`, read),
      }
    },
    (item, path) => {
      const value = count(item.value, `${path}.value`, true)
      return value === null ? null : { value }
    },
  )
  countFlows({ nodes, links }).forEach((flow, index) => {
    const { id, value } = nodes[index]!
    const { come, go } = flow ?? { come: 0, go: 0 }
    if (value == null || Math.max(come, go) <= value * EXACT) return
    report(
      `nodes[${index}].value`,
      `The node ${show(id)} has ${value} people, but ${come > value * EXACT ? `${come} come in by links` : `${go} go on or stop`}`,
      'Correct one of them: nobody can come or go who is not there.',
    )
  })
  const steps = nodes.flatMap(({ step }, index) => (step === null ? [] : [{ step, index }]))
  steps.sort((a, b) => a.step - b.step)
  steps.forEach(({ step, index }, place) => {
    if (step === place + 1) return
    const all = steps.map((other) => other.step).join(', ')
    const fix = 'Number them 1, 2, 3 and so on, each once.'
    reportMissing(`nodes[${index}].step`, `The steps are ${all}`, fix)
  })
  checkFunnel(
    nodes,
    links,
    steps.map(({ index }) => index),
    loading,
    report,
  )
  checkCycle(
    nodes,
    links,
    report,
    'People only move on, so give a page that comes again a node of its own, e.g. with the id "3:/pricing".',
  )
  return {
    options: { frame: read.frame(), format: read.format('format') ?? 'number', nodes, links },
    issues: read.issues,
  }
}

/** A step counts who did all steps before it, so nobody can join a journey after its first one. */
function checkFunnel(
  nodes: FlowNode[],
  links: FlowLink[],
  steps: number[],
  loading: boolean,
  report: Report,
): void {
  const flows = countFlows({ nodes, links })
  const edges = links.map(({ source, target }): Edge => [source, target])
  const next = listNext(nodes.length, edges)
  const before = listNext(
    nodes.length,
    edges.map(([from, to]): Edge => [to, from]),
  )
  const idOf = (node: number) => show(nodes[node]!.id)
  const valueOf = (node: number): Value => {
    const { value } = nodes[node]!
    if (value != null || loading) return value ?? null
    const flow = flows[node]
    return flow ? Math.max(flow.come, flow.go) : null
  }
  const only = 'Count only who did all steps before it'

  steps.forEach((node, place) => {
    const earlier = steps[place - 1]
    if (earlier === undefined) return
    const [value, most] = [valueOf(node), valueOf(earlier)]
    if (value !== null && most !== null && value > most * EXACT) {
      report(
        `nodes[${node}].value`,
        `Step ${place + 1}, ${idOf(node)}, has ${value} people, more than the ${most} of the step before`,
        `${only}, or use a path chart.`,
      )
    }
    const back = steps.slice(0, place).find((other) => findWay(node, other, next))
    if (back !== undefined) {
      report(
        'links',
        `The links lead from step ${place + 1}, ${idOf(node)}, back to the earlier step ${idOf(back)}`,
        'Number the steps in the order in which people do them.',
      )
    }
    // While a journey arrives, the link that leads to this one may still come.
    const start = loading ? null : findStart(node, earlier, steps, before)
    if (start !== null) {
      report(
        'links',
        `People get from ${idOf(start)} to step ${place + 1}, ${idOf(node)}, without the step before`,
        `${only}: every way to it has to pass ${idOf(earlier)}.`,
      )
    }
  })
}

/** A beginning, or another step, from which one gets to a step without passing the one before. */
function findStart(
  step: number,
  earlier: number,
  steps: number[],
  before: number[][],
): number | null {
  const seen = new Set([step])
  for (const node of seen) {
    if (node === earlier) continue
    if (node !== step && (before[node]!.length === 0 || steps.includes(node))) return node
    for (const other of before[node]!) seen.add(other)
  }
  return null
}

function readStep(value: unknown, path: string, read: Reader): number | null {
  if (value == null) return null
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value
  read.report(path, `${path} is ${show(value)}`, 'Use the number of the step, from 1.')
  return null
}

export const statuses = ['good', 'warning', 'bad'] as const
export type Status = (typeof statuses)[number]
export const linkKinds = ['component', 'driver'] as const
export type LinkKind = (typeof linkKinds)[number]

export type MetricNode = GraphNode & {
  previous: Value
  format: ValueFormat
  description?: string
} & OwnProps
/** What only some types have. */
type OwnProps = {
  status?: Status | undefined
  /** What exactly it counts, below its name. */
  sublabel?: string | undefined
}
export type MetricLink = GraphLink & { kind: LinkKind; label?: string }

export type MetricsOptions = {
  frame: FrameOptions
  direction: Direction
  nodes: MetricNode[]
  links: MetricLink[]
  compareLabel?: string
  legend?: boolean
}

type ReadText = (value: unknown, path: string) => string | undefined

type ReadOwn = (
  item: Record<string, unknown>,
  path: string,
  report: Report,
  text: ReadText,
) => OwnProps

type CheckRoot = (
  nodes: GraphNode[],
  links: GraphLink[],
  report: Report,
  reportMissing: Report,
) => void

function readMetrics(
  props: Props,
  loading = false,
  readOwn: ReadOwn,
  /** For types with one node on top, from which they lead down or to the right. */
  checkRoot?: CheckRoot,
): Read<MetricsOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read
  const format = read.format('format') ?? 'number'
  const text: ReadText = (value, path) => {
    if (typeof value === 'string') return value || undefined
    if (value != null) report(path, `${path} is ${show(value)}`, 'Use a string.')
    return undefined
  }
  const { nodes, links } = readGraph(
    read,
    props,
    '{source, target, kind}',
    (item, path) => ({
      previous: read.number(item.previous, `${path}.previous`, 'Use a finite number.'),
      format: read.formatOf(item.format, `${path}.format`) ?? format,
      ...readOwn(item, path, report, text),
      description: text(item.description, `${path}.description`),
    }),
    (item, path) => {
      const kind = linkKinds.find((name) => name === item.kind)
      if (!kind) {
        const how = item.kind == null ? reportMissing : report
        how(
          `${path}.kind`,
          `${path}.kind is ${show(item.kind)}`,
          'Use component if source is a part of target, or driver if it has an effect on it.',
        )
        return null
      }
      return { kind, label: text(item.label, `${path}.label`) }
    },
  )
  checkRoot?.(nodes, links, report, reportMissing)
  return {
    options: {
      frame: read.frame(),
      direction: checkRoot ? readDirection(read, 'down') : 'right',
      nodes,
      links,
      compareLabel: read.text('compareLabel'),
      legend: read.flag(props.legend, 'legend'),
    },
    issues: read.issues,
  }
}

const readStatus: ReadOwn = (item, path, report) => {
  const status = statuses.find((name) => name === item.status)
  if (item.status != null && !status) {
    report(`${path}.status`, `${path}.status is ${show(item.status)}`, 'Use good, warning or bad.')
  }
  return { status }
}

export const readRelations = (props: Props, loading?: boolean): Read<MetricsOptions> =>
  readMetrics(props, loading, readStatus)

export const readTree = (props: Props, loading?: boolean): Read<MetricsOptions> =>
  readMetrics(props, loading, readStatus, checkTree)

export const readMetricTree = (props: Props, loading?: boolean): Read<MetricsOptions> =>
  readMetrics(
    props,
    loading,
    (item, path, _, text) => ({ sublabel: text(item.sublabel, `${path}.sublabel`) }),
    checkMetricTree,
  )

const checkTree: CheckRoot = (nodes, links, report, reportMissing) => {
  const parents = group(links, ({ source }) => source)
  for (const [source, own] of parents) {
    if (own.length < 2) continue
    const targets = own.map(({ target }) => show(nodes[target]!.id)).join(' and ')
    report(
      'links',
      `${show(nodes[source]!.id)} is the source of links to ${targets}`,
      'In a tree every link goes from a child (source) to its one parent (target). Swap them if they are the wrong way around, or use a metric-tree or graph.',
    )
  }
  checkCycle(nodes, links, report, 'Remove one of these links, or use a graph.')
  const roots = nodes.filter((_, index) => !parents.has(index))
  if (roots.length > 1) {
    reportMissing(
      'links',
      `${roots.map(({ id }) => show(id)).join(' and ')} have no parent`,
      'Link all nodes but one to a parent, or use a graph.',
    )
  }
}

const checkMetricTree: CheckRoot = (nodes, links, report, reportMissing) => {
  checkCycle(
    nodes,
    links,
    report,
    'Remove one of these links, or use a graph for metrics that act on each other.',
  )
  const sources = new Set(links.map(({ source }) => source))
  const tops = nodes.filter((_, index) => !sources.has(index))
  if (tops.length > 1) {
    reportMissing(
      'links',
      `${tops.map(({ id }) => show(id)).join(' and ')} have no target`,
      'Link every metric (source) but the top one to what it is a part of or drives (target), and swap the two in links that are the wrong way around. With several on top, use a graph.',
    )
  }
}

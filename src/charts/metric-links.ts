import type { DataLabelMark, Rect } from '../core/layout.ts'
import type { Edge } from '../core/layers.ts'
import { colors, lineStyles, type Mark } from '../core/marks.ts'
import type { Measure } from '../core/measure.ts'
import type { LinkKind, MetricsOptions } from '../core/read-graph.ts'
import type { Direction } from '../core/direction.ts'
import type { Elbow } from '../core/elbow.ts'
import { type Card, SUBLABEL } from '../view/cards.ts'
import type { Wire } from './graph.ts'
import type { Drawing } from './plotted-chart.ts'

/** Metrics with their places in a graph. */
export type Metrics = {
  options: MetricsOptions
  layers: number[]
  /** The links as they are drawn, from one layer to a later one. */
  edges: Edge[]
  cards: MetricCard[]
}

export type MetricCard = Omit<Card, keyof Rect>

/** Metrics at one size, in pixels. */
export type Arrangement = {
  width: number
  height: number
  boxes: Rect[]
  wires: Wire<Elbow>[]
  marks: Mark[]
  labels: DataLabelMark[]
} & Partial<Pick<Drawing, 'anchor' | 'highlight'>>

export type Arrange = (
  metrics: Metrics,
  size: { width: number; height: number },
  measure: Measure,
) => Arrangement

export const CARD = { width: 116, most: 184 }

/** All cards are as high as the fullest one. */
export const cardHeight = ({ cards }: Metrics): number =>
  54 + (cards.some(({ sublabel }) => sublabel) ? SUBLABEL : 0)

/** Between the cards of a layer. */
export const GAP = 14
/** Between two layers. */
export const BETWEEN = 36
export const MOST_BETWEEN = 128
export const ARROW = 6

export const lineMark = (path: string, kind: LinkKind): Mark => ({
  kind: 'path',
  path,
  x: 0,
  y: 0,
  stroke: colors.axis,
  ...lineStyles[kind],
})

/** The head of an arrow whose tip is at a place, along the direction or against it. */
export function arrowMark(x: number, y: number, direction: Direction, isBack: boolean): Mark {
  const back = isBack ? ARROW : -ARROW
  const half = ARROW / 2
  const path =
    direction === 'right' ? `M0 0L${back} ${-half}V${half}Z` : `M0 0L${-half} ${back}H${half}Z`
  return { kind: 'path', path, x, y, fill: colors.axis }
}

export const labelMark = (x: number, y: number, label: string): DataLabelMark => ({
  x,
  y: y + 4,
  anchor: 'middle',
  label,
  quiet: true,
})

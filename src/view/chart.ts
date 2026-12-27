import type { ChartText } from '../core/text.ts'
import type { ChartType } from '../schema/specs.ts'
import type { Element } from './element.ts'

export type Config = { locale: string; text: ChartText }

/** What a chart gets from the one who shows it. */
export type Host = {
  /** Draws again, because something inside changed. */
  refresh: () => void
  /** An ID of its own on the page. */
  id: (part: string) => string
  /** Place for the actions, or null without any. */
  actions: () => Element | null
  /** Whether scripts run where it is shown; else it has to say everything at once. */
  isLive: () => boolean
}

export type View<Props> = {
  render: (props: Props, config: Config) => Element
  /** Whether what was rendered has another size than before, so it has to be rendered again. */
  measure?: () => boolean
  /** Paints and places, when the page has what was rendered. */
  settle?: () => void
  /** Stops listening. It can be rendered and settled again. */
  destroy?: () => void
}

/** A type of chart, for `createChart`. */
export type ChartComponent<Props> = {
  type: ChartType | null
  /** The least total height by default. */
  height?: number
  create: (host: Host) => View<Props>
  /** The type that such props are for; only `Chart` has it. */
  resolve?: (props: Props) => ChartComponent<Props>
}

import { joinSentences, type TableData, type TooltipContent } from '../core/describe.ts'
import type { Active } from '../core/geometry.ts'
import { type HostProps, specOf } from '../core/host-props.ts'
import type { Issue } from '../core/issue.ts'
import type { DataLabelMark } from '../core/layout.ts'
import type { Highlight, Mark } from '../core/marks.ts'
import { createMeasure, type Measure } from '../core/measure.ts'
import type { FrameOptions, Props } from '../core/read.ts'
import type { ReferenceMark } from '../core/references.ts'
import type { Shades } from '../core/shades.ts'
import type { ChartText } from '../core/text.ts'
import type { ChartType } from '../schema/specs.ts'
import type { Card, drawCards } from '../view/cards.ts'
import type { ChartComponent, Host, View } from '../view/chart.ts'
import { plotFallback } from '../view/data-table.ts'
import { type Element, h } from '../view/element.ts'
import { createFrame } from '../view/frame.ts'
import { createLegend, type LegendItem } from '../view/legend.ts'
import { createEffect, createUnchanged, memo } from '../view/memo.ts'
import { createPlot } from '../view/plot.ts'
import { createSize, type Size } from '../view/size.ts'
import { axes, type AxesProps, dataLabel, scaleKey } from '../view/texts.ts'

/** Props that only code can give, with what a click, tap or Enter selects. */
export type SelectExtras<Selection> = HostProps & {
  onSelect?: ((selection: Selection) => void) | undefined
}

export type Context = {
  locale: string
  text: ChartText
  /** More of the spec may come. Data that was complete before and only loads again is not. */
  loading: boolean
}

/** A spec made ready to be drawn at any size. */
export type ChartModel<Selection> = {
  frame: FrameOptions
  /** Nothing to draw yet or at all. */
  empty: boolean
  /** Total height that the data needs, unless the spec has one. */
  height?: number
  legend: LegendItem[]
  /** Default: when the drawing needs it. */
  showLegend: boolean | undefined
  /** Values shown as shades. */
  scale?: Shades | undefined
  notes: string[]
  /** What the chart says, for those who do not see it. */
  summary: string
  table: () => TableData
  /** Null when the place has no data anymore. */
  describe: (active: Active) => TooltipContent | null
  select: (active: Active) => Selection
}

/** A model at one size, in pixels. */
export type Drawing = {
  width: number
  height: number
  /** Painted on the canvas once per change; all else lies over it. */
  marks: Mark[]
  axes?: AxesProps
  references?: ReferenceMark[]
  /** Nodes that are elements instead of marks. */
  cards?: Card[]
  labels?: DataLabelMark[]
  /** There is no room for names beside the marks, so the legend has to give them. */
  needsLegend?: boolean
  notes?: string[]
  find: (x: number, y: number) => Active | null
  move: (active: Active | null, key: string) => Active | null
  /** Where the tooltip points to. */
  anchor: (active: Active) => { x: number; y: number }
  highlight: (active: Active) => Highlight[]
}

/** What makes a type: everything else is the same for all of them. */
export type Kind<Model extends ChartModel<Selection>, Selection> = {
  type: ChartType
  /** The least total height by default, also without data, so that no chart shrinks. */
  height?: number
  read: (spec: Props, context: Context) => { model: Model; issues: Issue[] }
  layout: (
    model: Model,
    size: { width: number; height: number },
    measure: Measure,
    context: Context,
  ) => Drawing
  /** Only for types with cards, so that the others are smaller. */
  drawCards?: typeof drawCards
}

const LABEL_SIZE = 11
export const DEFAULT_HEIGHT = 320
/** For types that are as high as they have rows, with room for a few. */
export const GROWING_HEIGHT = 240

/** Every chart with a plot. */
export const plotted = <Model extends ChartModel<Selection>, Selection>(
  kind: Kind<Model, Selection>,
): ChartComponent<SelectExtras<Selection>> => ({
  type: kind.type,
  height: kind.height ?? DEFAULT_HEIGHT,
  create: (host) => createPlotted(host, () => kind),
})

/** The kind may be another one after it has loaded what it needs. */
export function createPlotted<Model extends ChartModel<Selection>, Selection>(
  host: Host,
  kindOf: () => Kind<Model, Selection>,
): View<SelectExtras<Selection>> {
  const frame = createFrame(host)
  const legend = createLegend(host.refresh)
  const plot = createPlot(host)
  const size = createSize(host.refresh)
  const scroller = createScroller()
  const unchanged = createUnchanged<Props>()
  const contextOf = memo((locale: string, text: ChartText, loading: boolean): Context => ({
    locale,
    text,
    loading,
  }))
  const read = memo((kind: Kind<Model, Selection>, spec: Props, context: Context) =>
    kind.read(spec, context),
  )
  const layOut = memo(
    (kind: Kind<Model, Selection>, model: Model, size: Size, context: Context): Drawing =>
      kind.layout(model, size, createMeasure(size.font, LABEL_SIZE), context),
  )
  // The same elements for the same drawing, so that the pointer changes nothing in them.
  const textsOf = memo(
    ({ axes: ticks, references, labels, ...size }: Drawing, emphasis: string | null) => [
      ticks && axes(ticks, size),
      references?.map(({ label, text }) => text && dataLabel({ label, ...text })),
      labels?.map(({ series, ...label }) =>
        dataLabel({ ...label, dimmed: emphasis !== null && !!series && series !== emphasis }),
      ),
    ],
  )
  const cardsOf = memo(
    (kind: Kind<Model, Selection>, { cards }: Drawing) => cards && kind.drawCards?.(cards),
  )
  let complete: Props | null = null
  // Half a graph can need more than the whole. The page should not move when the rest arrives.
  let tallest = 0

  const surface = (
    kind: Kind<Model, Selection>,
    drawing: Drawing,
    model: Model,
    { label, text, onSelect }: { label: string; text: ChartText } & SelectExtras<Selection>,
  ): Element => {
    const emphasis = legend.emphasis(model.legend)
    return plot.render({
      ...drawing,
      emphasis,
      label,
      text,
      describe: model.describe,
      onSelect: onSelect && ((active) => onSelect(model.select(active))),
      cards: cardsOf(kind, drawing),
      texts: textsOf(drawing, emphasis),
    })
  }

  return {
    render(props, { locale, text }) {
      const kind = kindOf()
      const loading = props.loading === true
      const spec = unchanged(specOf(props))
      if (!loading) complete = spec
      const arriving = loading && complete !== spec
      const context = contextOf(locale, text, arriving)
      const { model, issues } = read(kind, spec, context)
      const needed = Math.max(kind.height ?? DEFAULT_HEIGHT, model.height ?? 0)
      if (arriving) tallest = Math.max(tallest, needed)
      const space = size.current()
      const drawing =
        space && !model.empty && issues.length === 0 ? layOut(kind, model, space, context) : null
      const type = text.types[kind.type]
      const { title } = model.frame
      const hasKeys = model.showLegend ?? drawing?.needsLegend

      return frame({
        options: model.frame,
        type,
        text,
        loading,
        problem: issues.length > 0 ? { message: text.error, fixes: issues } : null,
        empty: model.empty,
        defaultHeight: Math.max(needed, tallest),
        legend:
          (hasKeys || model.scale) &&
          h(
            'div',
            { class: 'tc-keys' },
            model.scale && scaleKey(model.scale),
            hasKeys && legend.render(model.legend, text),
          ),
        notes: [...(drawing?.notes ?? []), ...model.notes],
        table: model.table,
        className: props.className,
        plotRef: size.ref,
        content:
          drawing && space
            ? scroller.render(
                drawing,
                space,
                surface(kind, drawing, model, {
                  label: joinSentences([title ?? '', type, model.summary]),
                  text,
                  // A model may write any key into a spec, but only code can give a function.
                  onSelect: typeof props.onSelect === 'function' ? props.onSelect : undefined,
                }),
              )
            : plotFallback(
                title ?? type,
                model.table,
                host.isLive(),
                joinSentences([type, model.summary]),
              ),
      })
    },
    measure: size.measure,
    settle() {
      size.settle()
      scroller.settle()
      plot.settle()
    },
    destroy() {
      size.destroy()
      plot.destroy()
    },
  }
}

/** A drawing that needs more space than there is scrolls inside its chart. */
function createScroller() {
  let node: HTMLElement | null = null
  let start = { left: 0, top: 0 }
  let last = { left: 0, top: 0 }
  const opening = createEffect()
  return {
    render({ width, height, move, anchor }: Drawing, size: Size, content: Element): Element {
      if (width <= size.width && height <= size.height) return content
      const first = move(null, 'Home')
      const { x, y } = first ? anchor(first) : { x: 0, y: 0 }
      start = { left: x - size.width / 2, top: y - size.height / 2 }
      return h(
        'div',
        {
          key: 'scroll',
          class: 'tc-scroll',
          ref(next: HTMLElement | null) {
            node = next
            last = { left: 0, top: 0 }
            opening.stop()
          },
        },
        h('div', { style: { width, height } }, content),
      )
    },
    // It opens where reading starts, e.g. at the root of a tree, until the reader scrolls.
    settle(): void {
      const scroller = node
      if (!scroller) return
      opening.run([start.left, start.top], () => {
        if (scroller.scrollLeft !== last.left || scroller.scrollTop !== last.top) return
        scroller.scrollLeft = start.left
        scroller.scrollTop = start.top
        last = { left: scroller.scrollLeft, top: scroller.scrollTop }
      })
    },
  }
}

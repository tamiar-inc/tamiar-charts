import {
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { joinSentences, type TableData, type TooltipContent } from '../core/describe.ts'
import type { Active } from '../core/geometry.ts'
import type { Issue } from '../core/issue.ts'
import type { DataLabelMark } from '../core/layout.ts'
import type { Mark } from '../core/marks.ts'
import { createMeasure, type Measure } from '../core/measure.ts'
import type { FrameOptions, Props } from '../core/read.ts'
import type { ReferenceMark } from '../core/references.ts'
import type { Shades } from '../core/shades.ts'
import type { ChartText } from '../core/text.ts'
import { Axes, type AxesProps } from '../parts/axes.tsx'
import { type Card, Cards } from '../parts/cards.tsx'
import { DataLabel } from '../parts/data-label.tsx'
import { type ChartExtras, Frame } from '../parts/frame.tsx'
import { Guard } from '../parts/guard.tsx'
import { Legend, type LegendItem, useEmphasis } from '../parts/legend.tsx'
import { Plot } from '../parts/plot.tsx'
import { PlotFallback } from '../parts/plot-fallback.tsx'
import { useChartConfig } from '../parts/provider.tsx'
import { ScaleKey } from '../parts/scale-key.tsx'
import { useSize } from '../parts/use-size.ts'
import { useSpec } from '../parts/use-spec.ts'
import type { ChartType } from '../schema/specs.ts'

/** Props that only React code can give, with what a click, tap or Enter selects. */
export type SelectExtras<Selection> = ChartExtras & {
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
  /** Marks the active place, as SVG. */
  highlight: (active: Active) => ReactNode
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
}

const LABEL_SIZE = 11
export const DEFAULT_HEIGHT = 320
/** For types that are as high as they have rows, with room for a few. */
export const GROWING_HEIGHT = 240

type PlottedProps<Model extends ChartModel<Selection>, Selection> = {
  /** Has to be the same object as long as it does the same. */
  kind: Kind<Model, Selection>
  props: SelectExtras<Selection>
}

/** Every chart with a plot. */
export function PlottedChart<Model extends ChartModel<Selection>, Selection>({
  kind,
  props,
}: PlottedProps<Model, Selection>): ReactElement {
  const config = useChartConfig(props.locale)
  return (
    <Guard
      type={kind.type}
      props={props}
      text={config.text}
      defaultHeight={kind.height ?? DEFAULT_HEIGHT}
    >
      <PlottedBody kind={kind} props={props} {...config} />
    </Guard>
  )
}

function PlottedBody<Model extends ChartModel<Selection>, Selection>({
  kind,
  props,
  locale,
  text,
}: PlottedProps<Model, Selection> & Omit<Context, 'loading'>): ReactElement {
  const loading = props.loading === true
  const spec = useSpec(props)
  const [complete, setComplete] = useState<Props | null>(null)
  if (!loading && complete !== spec) setComplete(spec)
  const arriving = loading && complete !== spec
  const context = useMemo(() => ({ locale, text, loading: arriving }), [locale, text, arriving])
  const { model, issues } = useMemo(() => kind.read(spec, context), [kind, spec, context])
  const needed = Math.max(kind.height ?? DEFAULT_HEIGHT, model.height ?? 0)
  // Half a graph can need more than the whole. The page should not move when the rest arrives.
  const [tallest, setTallest] = useState(0)
  if (arriving && needed > tallest) setTallest(needed)
  const [plotRef, size] = useSize()
  const drawing = useMemo(
    () =>
      size && !model.empty && issues.length === 0
        ? kind.layout(model, size, createMeasure(size.font, LABEL_SIZE), context)
        : null,
    [kind, model, issues, size, context],
  )
  const keys = model.legend.filter(({ passive }) => !passive).map(({ name }) => name)
  const { emphasis, ...legend } = useEmphasis(keys)
  const type = text.types[kind.type]
  const { title } = model.frame
  const { onSelect } = props
  const hasKeys = model.showLegend ?? drawing?.needsLegend

  return (
    <Frame
      options={model.frame}
      type={type}
      text={text}
      loading={loading}
      problem={issues.length > 0 ? { message: text.error, fixes: issues } : null}
      empty={model.empty}
      defaultHeight={Math.max(needed, tallest)}
      legend={
        (hasKeys || model.scale) && (
          <div className="tc-keys">
            {model.scale && <ScaleKey {...model.scale} />}
            {hasKeys && <Legend items={model.legend} text={text} {...legend} />}
          </div>
        )
      }
      notes={[...(drawing?.notes ?? []), ...model.notes]}
      table={model.table}
      actions={props.actions}
      className={props.className}
      plotRef={plotRef}
    >
      {drawing ? (
        <Scroller drawing={drawing} size={size!}>
          <Plot
            {...drawing}
            emphasis={emphasis}
            label={joinSentences([title ?? '', type, model.summary])}
            text={text}
            cards={drawing.cards && <Cards cards={drawing.cards} />}
            describe={model.describe}
            onSelect={onSelect && ((active) => onSelect(model.select(active)))}
          >
            {drawing.axes && <Axes {...drawing.axes} {...drawing} />}
            {drawing.references?.map(
              ({ label, text }, index) => text && <DataLabel key={index} label={label} {...text} />,
            )}
            {drawing.labels?.map(({ series, ...label }, index) => (
              <DataLabel
                key={index}
                {...label}
                dimmed={emphasis !== null && !!series && series !== emphasis}
              />
            ))}
          </Plot>
        </Scroller>
      ) : (
        <PlotFallback
          summary={joinSentences([type, model.summary])}
          label={title ?? type}
          table={model.table}
        />
      )}
    </Frame>
  )
}

/** A drawing that needs more space than there is scrolls inside its chart. */
function Scroller({
  drawing: { width, height, move, anchor },
  size,
  children,
}: {
  drawing: Drawing
  size: { width: number; height: number }
  children: ReactElement
}): ReactElement {
  const scroller = useRef<HTMLDivElement>(null)
  const last = useRef(0)
  const first = move(null, 'Home')
  const top = first ? anchor(first).y - size.height / 2 : 0
  // It opens where reading starts, e.g. at the root of a tree, until the reader scrolls.
  useLayoutEffect(() => {
    const node = scroller.current
    if (!node || node.scrollTop !== last.current) return
    node.scrollTop = top
    last.current = node.scrollTop
  }, [top])
  if (width <= size.width && height <= size.height) return children
  return (
    <div className="tc-scroll" ref={scroller}>
      <div style={{ width, height }}>{children}</div>
    </div>
  )
}

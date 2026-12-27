import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { speak, type TooltipContent } from '../core/describe.ts'
import type { Active } from '../core/geometry.ts'
import type { Highlight, Mark } from '../core/marks.ts'
import type { ChartText } from '../core/text.ts'
import { Canvas } from './canvas.tsx'
import { Tooltip } from './tooltip.tsx'

export type PlotProps = {
  width: number
  height: number
  /** Painted once per change; what the pointer does is drawn over it. */
  marks: Mark[]
  /** The series to bring forward, if any. */
  emphasis?: string | null
  /** Name and summary for screen readers. */
  label: string
  text: ChartText
  find: (x: number, y: number) => Active | null
  move: (active: Active | null, key: string) => Active | null
  /** Null when the place has no data anymore. */
  describe: (active: Active) => TooltipContent | null
  /** Where the tooltip points to. */
  anchor: (active: Active) => { x: number; y: number }
  highlight: (active: Active) => Highlight[]
  onSelect?: ((active: Active) => void) | undefined
  /** Elements between the marks and the texts. */
  cards?: ReactNode
  /** Texts, as SVG. */
  children?: ReactNode
}

const drawHighlight = (
  {
    kind: Shape,
    class: className,
    'vector-effect': vectorEffect,
    ...shape
  }: Highlight & {
    'vector-effect'?: string
  },
  index: number,
) => <Shape key={index} {...shape} {...{ className, vectorEffect }} />

/** The drawing area: one tab stop, with the same pointer, touch and keyboard use in every type. */
export function Plot({
  width,
  height,
  marks,
  emphasis = null,
  label,
  text,
  find,
  move,
  describe,
  anchor,
  highlight,
  onSelect,
  cards,
  children,
}: PlotProps): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<{ active: Active; by: 'pointer' | 'key' } | null>(null)
  const help = useId()
  const content = state && describe(state.active)
  const active = content && state.active
  const point = active && anchor(active)

  // Touch has no leave: a tap elsewhere closes the tooltip.
  const open = active !== null
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setState(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const { x, y } = point ?? {}
  const byKey = state?.by === 'key'
  useEffect(() => {
    const scroller = root.current!.closest('.tc-scroll')
    if (!scroller || !byKey || x === undefined || y === undefined) return
    const { clientWidth, clientHeight } = scroller
    scroller.scrollTo({ left: x - clientWidth / 2, top: y - clientHeight / 2 })
  }, [byKey, x, y])

  const at = (event: { clientX: number; clientY: number }): Active | null => {
    const box = root.current!.getBoundingClientRect()
    return find(event.clientX - box.left, event.clientY - box.top)
  }
  const track = (event: PointerEvent) => {
    const found = at(event)
    setState((old) =>
      old && found && old.active.index === found.index && old.active.series === found.series
        ? old
        : found && { active: found, by: 'pointer' },
    )
  }
  const press = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const next = move(active, event.key)
    if (next) setState({ active: next, by: 'key' })
    else if (event.key === 'Escape' && active) setState(null)
    else if ((event.key === 'Enter' || event.key === ' ') && active && onSelect) onSelect(active)
    else return
    event.preventDefault()
  }

  return (
    <div
      ref={root}
      className="tc-surface"
      role="application"
      aria-label={label}
      aria-describedby={help}
      tabIndex={0}
      data-selectable={onSelect ? true : undefined}
      onPointerDown={track}
      onPointerMove={track}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setState(null)}
      onPointerCancel={() => setState(null)}
      onClick={(event) => {
        const found = at(event)
        if (found) onSelect?.(found)
      }}
      onKeyDown={press}
      onBlur={() => setState(null)}
    >
      <Canvas width={width} height={height} marks={marks} emphasis={emphasis} />
      {cards}
      <svg width={width} height={height} aria-hidden="true">
        {active && highlight(active).map(drawHighlight)}
        {children}
      </svg>
      {content && point && <Tooltip content={content} {...point} />}
      <div className="tc-hidden" role="status">
        {state?.by === 'key' && content ? speak(content) : ''}
      </div>
      <span id={help} className="tc-hidden">
        {text.help}
      </span>
    </div>
  )
}

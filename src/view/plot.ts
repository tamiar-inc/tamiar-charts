import { speak, type TooltipContent } from '../core/describe.ts'
import type { Active } from '../core/geometry.ts'
import type { Highlight } from '../core/marks.ts'
import type { ChartText } from '../core/text.ts'
import { createCanvas, type Picture } from './canvas.ts'
import type { Host } from './chart.ts'
import { type Child, type Element, h } from './element.ts'
import { createEffect } from './memo.ts'
import { createTooltip, type Point } from './tooltip.ts'

export type PlotProps = Picture & {
  /** Name and summary for screen readers. */
  label: string
  text: ChartText
  find: (x: number, y: number) => Active | null
  move: (active: Active | null, key: string) => Active | null
  /** Null when the place has no data anymore. */
  describe: (active: Active) => TooltipContent | null
  /** Where the tooltip points to. */
  anchor: (active: Active) => Point
  highlight: (active: Active) => Highlight[]
  onSelect?: ((active: Active) => void) | undefined
  /** Elements between the marks and the texts. */
  cards?: Child
  /** Texts, as SVG. */
  texts?: Child
}

type Place = { active: Active; by: 'pointer' | 'key' }

/** The drawing area: one tab stop, with the same pointer, touch and keyboard use in every type. */
export function createPlot(host: Host) {
  let root: HTMLElement | null = null
  let place: Place | null = null
  let props: PlotProps
  /** The place as it was rendered last. */
  let shown: (Place & { content: TooltipContent; point: Point }) | null = null
  const canvas = createCanvas(host.refresh)
  const tooltip = createTooltip()
  const leaving = createEffect()
  const scrolling = createEffect()

  const go = (next: Place | null) => {
    if (next === place) return
    place = next
    host.refresh()
  }
  const close = () => go(null)
  const at = (event: MouseEvent): Active | null => {
    const box = root!.getBoundingClientRect()
    return props.find(event.clientX - box.left, event.clientY - box.top)
  }
  const track = (event: PointerEvent) => {
    const active = at(event)
    const old = place?.active
    if (active && old?.index === active.index && old.series === active.series) return
    go(active && { active, by: 'pointer' })
  }
  const press = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const active = shown && shown.active
    const next = props.move(active, event.key)
    if (next) go({ active: next, by: 'key' })
    else if (event.key === 'Escape' && active) close()
    else if ((event.key === 'Enter' || event.key === ' ') && active && props.onSelect) {
      props.onSelect(active)
    } else return
    event.preventDefault()
  }

  return {
    render(next: PlotProps): Element {
      props = next
      const { width, height, label, text, describe, anchor, highlight, onSelect } = next
      const content = place && describe(place.active)
      shown = place && content && { ...place, content, point: anchor(place.active) }
      const help = host.id('help')
      return h(
        'div',
        {
          key: 'surface',
          class: 'tc-surface',
          role: 'application',
          'aria-label': label,
          'aria-describedby': help,
          tabindex: 0,
          'data-selectable': onSelect ? 'true' : undefined,
          ref(node: HTMLElement | null) {
            root = node
            if (node) return
            leaving.stop()
            close()
          },
          onpointerdown: track,
          onpointermove: track,
          onpointerleave: (event: PointerEvent) => event.pointerType === 'mouse' && close(),
          onpointercancel: close,
          onclick(event: MouseEvent) {
            const active = at(event)
            if (active) props.onSelect?.(active)
          },
          onkeydown: press,
          onblur: close,
        },
        canvas.render(next),
        next.cards,
        h(
          'svg',
          { width, height, 'aria-hidden': true },
          shown && highlight(shown.active).map(({ kind, ...shape }) => h(kind, shape)),
          next.texts,
        ),
        shown && tooltip.render(shown.content),
        h(
          'div',
          { key: 'status', class: 'tc-hidden', role: 'status' },
          shown?.by === 'key' && speak(shown.content),
        ),
        h('span', { id: help, class: 'tc-hidden' }, text.help),
      )
    },

    settle(): void {
      if (!root) return
      canvas.settle(props)
      if (shown) tooltip.settle(shown.content, shown.point)
      // Touch has no leave: a tap elsewhere closes the tooltip.
      leaving.run([!shown], () => {
        if (!shown) return
        const leave = (event: Event) => {
          if (!root?.contains(event.target as Node)) close()
        }
        document.addEventListener('pointerdown', leave)
        return () => document.removeEventListener('pointerdown', leave)
      })
      scrolling.run([shown?.by, shown?.point.x, shown?.point.y], () => {
        const scroller = root!.closest('.tc-scroll')
        if (!scroller || shown?.by !== 'key') return
        const { x, y } = shown.point
        const { clientWidth, clientHeight } = scroller
        scroller.scrollTo({ left: x - clientWidth / 2, top: y - clientHeight / 2 })
      })
    },

    destroy(): void {
      canvas.destroy()
      tooltip.destroy()
      leaving.stop()
    },
  }
}

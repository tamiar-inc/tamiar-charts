import { type ReactElement, useState } from 'react'
import type { Swatch as SwatchData } from '../core/describe.ts'
import type { ChartText } from '../core/text.ts'
import { Swatch } from './swatch.tsx'

export type LegendItem = {
  name: string
  /** Shown in place of the name. */
  label?: string
  swatch: SwatchData
  /** Explains a style, e.g. dashed, instead of naming a series. */
  passive?: boolean
}

/** Emphasis on one series: while pointed at in the legend, or until chosen again. */
export function useEmphasis(names: string[]) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const current = hovered ?? pinned
  return {
    emphasis: current !== null && names.includes(current) ? current : null,
    pinned,
    hover: setHovered,
    toggle: (name: string) => setPinned((old) => (old === name ? null : name)),
  }
}

const MAX_ITEMS = 8

export function Legend({
  items,
  pinned,
  hover,
  toggle,
  text,
}: Omit<ReturnType<typeof useEmphasis>, 'emphasis'> & {
  items: LegendItem[]
  text: ChartText
}): ReactElement {
  const [open, setOpen] = useState(false)
  const series = items.filter((item) => !item.passive)
  const shown = open || series.length <= MAX_ITEMS + 1 ? series : series.slice(0, MAX_ITEMS)
  const hidden = series.length - shown.length
  return (
    <ul className="tc-legend">
      {shown.map(({ name, label = name, swatch }, index) => (
        <li key={index}>
          <button
            type="button"
            className="tc-key"
            title={label}
            aria-pressed={pinned === name}
            onPointerEnter={(event) => event.pointerType === 'mouse' && hover(name)}
            onPointerLeave={() => hover(null)}
            onClick={() => toggle(name)}
          >
            <Swatch {...swatch} />
            <span>{label}</span>
          </button>
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button type="button" className="tc-key" onClick={() => setOpen(true)}>
            {text.more(hidden)}
          </button>
        </li>
      )}
      {items.map(
        ({ name, swatch, passive }) =>
          passive && (
            <li key={`passive ${name}`} className="tc-key">
              <Swatch {...swatch} />
              <span>{name}</span>
            </li>
          ),
      )}
    </ul>
  )
}

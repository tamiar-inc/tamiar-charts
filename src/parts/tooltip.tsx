import { type ReactElement, useLayoutEffect, useRef } from 'react'
import type { TooltipContent } from '../core/describe.ts'
import { Swatch } from './swatch.tsx'

const OFFSET = 14
const EDGE = 8

/** Floats beside a point of its plot, above everything else and inside the window. */
export function Tooltip({
  content,
  x,
  y,
}: {
  content: TooltipContent
  x: number
  y: number
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const hasSwatches = content.rows.some(({ swatch }) => swatch)

  // The top layer escapes any overflow or stacking of the page.
  useLayoutEffect(() => ref.current!.showPopover?.(), [])

  useLayoutEffect(() => {
    const node = ref.current!
    const plot = node.parentElement!
    const place = () => {
      const from = plot.getBoundingClientRect()
      const { width, height } = node.getBoundingClientRect()
      const page = document.documentElement
      const right = from.left + x + OFFSET
      const fits = right + width + EDGE <= page.clientWidth
      const left = fits ? right : from.left + x - OFFSET - width
      const top = from.top + y - height / 2
      node.style.left = `${Math.max(EDGE, left)}px`
      node.style.top = `${Math.max(EDGE, Math.min(top, page.clientHeight - height - EDGE))}px`
    }
    place()
    window.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [content, x, y])

  return (
    <div ref={ref} className="tc-tooltip" popover="manual" aria-hidden="true">
      <div className="tc-tooltip-title">
        {content.title}
        {content.note && <span className="tc-muted"> · {content.note}</span>}
      </div>
      <table>
        <tbody>
          {content.rows.map((row, index) => (
            <tr key={index} data-active={row.active || undefined}>
              {hasSwatches && <td>{row.swatch && <Swatch {...row.swatch} />}</td>}
              <th scope="row">{row.name}</th>
              <td className="tc-value">{row.value}</td>
              {row.change && <td className="tc-value tc-muted">{row.change}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {content.more && <div className="tc-muted">{content.more}</div>}
    </div>
  )
}

import { type RefCallback, useCallback, useRef, useState } from 'react'

export type Size = { width: number; height: number; font: string }

/** Follows the size and font of an element; null until it is on the page. */
export function useSize(): [RefCallback<HTMLElement>, Size | null] {
  const [size, setSize] = useState<Size | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  // Works without the cleanup of ref callbacks, which React 18 does not have.
  const ref = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect()
    if (!node) return
    const update = () => {
      const width = node.clientWidth
      const height = node.clientHeight
      const font = getComputedStyle(node).fontFamily || 'sans-serif'
      setSize((old) =>
        old && old.width === width && old.height === height && old.font === font
          ? old
          : { width, height, font },
      )
    }
    update()
    observer.current = new ResizeObserver(update)
    observer.current.observe(node)
  }, [])
  return [ref, size && size.width > 0 && size.height > 0 ? size : null]
}

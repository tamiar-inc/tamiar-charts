import { type RefCallback, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export type Size = { width: number; height: number; font: string }

/** React 18 warns about layout effects on a server, where no effect runs anyway. */
const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

/** Follows the size and font of an element; null until it is on the page. */
export function useSize(): [RefCallback<HTMLElement>, Size | null] {
  const [size, setSize] = useState<Size | null>(null)
  const latest = useRef<Size | null>(null)
  const element = useRef<HTMLElement | null>(null)
  const observer = useRef<ResizeObserver | null>(null)

  /** Whether the size is another one than before. */
  const measure = useCallback((): boolean => {
    const node = element.current
    if (!node) return false
    const { clientWidth: width, clientHeight: height } = node
    const font = getComputedStyle(node).fontFamily || 'sans-serif'
    const old = latest.current
    if (old?.width === width && old.height === height && old.font === font) return false
    latest.current = { width, height, font }
    setSize(latest.current)
    return true
  }, [])

  // Works without the cleanup of ref callbacks, which React 18 does not have.
  const ref = useCallback(
    (node: HTMLElement | null) => {
      element.current = node
      observer.current?.disconnect()
      if (!node) return
      measure()
      observer.current = new ResizeObserver(measure)
      observer.current.observe(node)
    },
    [measure],
  )

  // What was just rendered may take space, e.g. a note under the plot. The next render is for
  // that, before anything is seen. Only one, because a note can depend on the space.
  const again = useRef(false)
  useBrowserLayoutEffect(() => {
    again.current = !again.current && measure()
  })

  return [ref, size && size.width > 0 && size.height > 0 ? size : null]
}

import { createEffect } from './memo.ts'

export type Size = { width: number; height: number; font: string }

/** Follows the size and font of an element; null until it is on the page. */
export function createSize(refresh: () => void) {
  let node: HTMLElement | null = null
  let size: Size | null = null
  const observing = createEffect()
  let wasHidden = false

  /** Whether the size is another one than before. */
  const measure = (): boolean => {
    if (!node) return false
    // It keeps its size meanwhile. Afterwards it is drawn again, as colors may have changed.
    if (isHidden(node)) {
      wasHidden = true
      return false
    }
    const { clientWidth: width, clientHeight: height } = node
    const font = getComputedStyle(node).fontFamily || 'sans-serif'
    const isSame = size?.width === width && size.height === height && size.font === font
    if (isSame && !wasHidden) return false
    wasHidden = false
    size = { width, height, font }
    return true
  }

  return {
    ref(next: HTMLElement | null) {
      node = next
      observing.stop()
    },
    measure,
    settle(): void {
      observing.run([node], () => {
        if (!node) return
        const observer = new ResizeObserver(() => measure() && refresh())
        observer.observe(node)
        return () => observer.disconnect()
      })
    },
    destroy: observing.stop,
    current: (): Size | null => (size && size.width > 0 && size.height > 0 ? size : null),
  }
}

/**
 * For an element whose content is drawn at its size. Without styles.css, which takes this away, the
 * content would make it larger, and so itself, without end.
 */
export const KEEPS_SIZE = { contain: 'var(--tc-contain, size)' }

/** Not displayed, or not on the page. */
export const isHidden = (node: Element): boolean => node.getClientRects().length === 0

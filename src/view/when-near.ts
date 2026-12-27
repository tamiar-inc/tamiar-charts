import { isHidden } from './size.ts'

/** How far from the screen a chart is drawn already, in pixels. */
const MARGIN = 300

/** Runs `act` once: now if the element is on the screen or close to it, else when it gets there. */
export function whenNear(node: Element, act: () => void): () => void {
  const { top, bottom } = node.getBoundingClientRect()
  if (!isHidden(node) && bottom > -MARGIN && top < innerHeight + MARGIN) {
    act()
    return () => {}
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      act()
    },
    { rootMargin: `${MARGIN}px`, scrollMargin: `${MARGIN}px` },
  )
  observer.observe(node)
  return () => observer.disconnect()
}

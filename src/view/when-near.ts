import { isHidden } from './size.ts'

/** How far from the screen a chart is drawn already, in pixels. */
const MARGIN = 300

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>

const isNear = (node: Element, box: Box): boolean => {
  const { left, top, right, bottom } = node.getBoundingClientRect()
  return (
    bottom > box.top - MARGIN &&
    top < box.bottom + MARGIN &&
    right > box.left - MARGIN &&
    left < box.right + MARGIN
  )
}

/** Whether a part of a chart is in sight or close to it, if the chart scrolls. */
export function isShown(node: Element): boolean {
  const scroller = node.closest('.tc-scroll')
  return !scroller || isNear(node, scroller.getBoundingClientRect())
}

/** Runs `act` once: now if the element is on the screen or close to it, else when it gets there. */
export function whenNear(node: Element, act: () => void): () => void {
  const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
  if (!isHidden(node) && isNear(node, screen)) {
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

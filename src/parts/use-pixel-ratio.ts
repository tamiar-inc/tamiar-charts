import { useSyncExternalStore } from 'react'

function subscribe(notify: () => void): () => void {
  let query: MediaQueryList
  // The query only tells that the ratio is not the same anymore, so each change needs a new one.
  const follow = () => {
    query = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    query.addEventListener('change', change, { once: true })
  }
  const change = () => {
    follow()
    notify()
  }
  follow()
  // In WebKit, zoom changes the ratio but not the query.
  window.addEventListener('resize', notify)
  return () => {
    query.removeEventListener('change', change)
    window.removeEventListener('resize', notify)
  }
}

/** Follows zoom and moves to another screen. */
export const usePixelRatio = (): number =>
  useSyncExternalStore(
    subscribe,
    () => devicePixelRatio,
    () => 1,
  )

import { vi } from 'bun:test'

/** Tells what it observes with `isIntersecting`, when its entry in the list is called. */
export const fakeObserver = (list: (() => void)[]) =>
  class {
    notify: () => void
    constructor(notify: (entries: object[]) => void) {
      this.notify = () => notify([{ isIntersecting: true }])
    }
    observe() {
      list.push(this.notify)
    }
    disconnect() {
      if (list.includes(this.notify)) list.splice(list.indexOf(this.notify), 1)
    }
  }

/** How many listeners each target has, by the type of the event. */
export function countListeners(targets: Record<string, EventTarget>) {
  const listeners = new Map<string, Set<unknown>>()
  const follow = (name: string, target: EventTarget) => {
    const { addEventListener, removeEventListener } = target
    const listenersOf = (type: string) => {
      const key = `${name} ${type}`
      return listeners.get(key) ?? listeners.set(key, new Set()).get(key)!
    }
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      listenersOf(type).add(listener)
      addEventListener.call(target, type, listener, options)
    })
    vi.spyOn(target, 'removeEventListener').mockImplementation((type, listener, options) => {
      listenersOf(type).delete(listener)
      removeEventListener.call(target, type, listener, options)
    })
  }
  for (const [name, target] of Object.entries(targets)) follow(name, target)
  const matchMedia = window.matchMedia.bind(window)
  let queries = 0
  vi.stubGlobal('matchMedia', (query: string) => {
    const list = matchMedia(query)
    follow(`query ${queries++}`, list)
    return list
  })
  return () => [...listeners].flatMap(([key, { size }]) => (size > 0 ? [key] : []))
}

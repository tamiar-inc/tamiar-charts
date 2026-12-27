import { useSyncExternalStore } from 'react'

/** The code of each example, in the order of lib/remark/remark-charts.ts. */
export const codeLabels = ['React', 'Vue', 'Svelte', 'Solid', 'JSON'] as const
export type CodeLabel = (typeof codeLabels)[number]

const storageKey = 'code'
const listeners = new Set<() => void>()
/** For this page, if nothing can be stored. */
let chosen: CodeLabel = codeLabels[0]

function read(): CodeLabel {
  try {
    const stored = localStorage.getItem(storageKey)
    return codeLabels.find((label) => label === stored) ?? chosen
  } catch {
    return chosen
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Another tab may have changed it.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function chooseCode(label: CodeLabel) {
  chosen = label
  try {
    localStorage.setItem(storageKey, label)
  } catch {
    // Private mode: the choice lasts until the page is loaded again.
  }
  for (const listener of listeners) listener()
}

/** The same for all examples, also on the next page and the next visit. */
export const useCodeChoice = () => useSyncExternalStore(subscribe, read, () => codeLabels[0])

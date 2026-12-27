import { useEffect, useState } from 'react'
import type { World } from '../world/index.ts'

let loaded: World | null = null

/** The borders are as large as all charts together, so they come when a map is shown. */
export function useWorld(): { world: World | null; error: Error | null } {
  const [state, setState] = useState<{ world: World | null; error: Error | null }>({
    world: loaded,
    error: null,
  })
  useEffect(() => {
    if (state.world) return
    let isCurrent = true
    import('../world/index.ts').then(
      ({ world }) => {
        loaded = world
        if (isCurrent) setState({ world, error: null })
      },
      (error: unknown) => {
        if (isCurrent)
          setState({
            world: null,
            error: error instanceof Error ? error : new Error(String(error)),
          })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [state.world])
  return state
}

import { flushSync, hydrate, mount, unmount } from 'svelte'
import type { Framework, Scene } from './scene.ts'
import SceneView from './scene.svelte'

export const svelte: Framework = {
  strayKeys: { actions: { stray: 'stray' }, ref: 'stray', key: 'stray' },
  async open(container, first, onServerHtml) {
    const page = (onServerHtml ? hydrate : mount)(SceneView, {
      target: container,
      props: { first },
      recover: false,
    }) as { change: (edit: (scene: Scene) => void) => void }
    const act = async (cause: () => void) => {
      cause()
      flushSync()
    }
    await act(() => {})
    return {
      act,
      change: (edit) => act(() => page.change(edit)),
      unmount: () => unmount(page),
    }
  },
  async toHtml(first) {
    const { render } = await import('svelte/server')
    return render(SceneView, { props: { first } }).body
  },
}

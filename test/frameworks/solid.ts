import { dynamic, hydrate, type JSX, render } from '@solidjs/web'
import { createComponent, createSignal, createStore, flush, merge, Repeat } from 'solid-js'
import { ChartProvider, LineChart } from '../../src/solid/index.ts'
import type { Framework, Scene } from './scene.ts'

function Counter() {
  const [count, setCount] = createSignal(0)
  return createComponent(
    dynamic(() => 'button'),
    {
      type: 'button',
      class: 'counter',
      onClick: () => setCount((before) => before + 1),
      get children() {
        return String(count())
      },
    },
  )
}

/** Without JSX, which would need a compiler for a server and another one for a browser. */
const page = (scene: Scene) => () =>
  scene.providers.reduceRight<() => JSX.Element>(
    (content, _, index) => () =>
      createComponent(
        ChartProvider,
        merge(() => scene.providers[index], {
          get children() {
            return content()
          },
        }),
      ),
    () =>
      createComponent(Repeat, {
        get count() {
          return scene.charts.length
        },
        children: (index: number) =>
          createComponent(
            LineChart,
            merge(
              () => scene.charts[index]!.props,
              () =>
                scene.charts[index]!.hasCounter
                  ? {
                      get actions() {
                        return createComponent(Counter, {})
                      },
                    }
                  : {},
            ),
          ),
      }),
  )()

export const solid: Framework = {
  strayKeys: { actions: [{ stray: 'stray' }], ref: 'stray', onSelect: 'stray()' },
  async open(container, first, onServerHtml) {
    // The script of a server makes it, before anything else runs.
    if (onServerHtml) Object.assign(globalThis, { _$HY: { events: [], r: {} } })
    const [scene, setScene] = createStore(first)
    const unmount = (onServerHtml ? hydrate : render)(page(scene), container)
    const act = async (cause: () => void) => {
      cause()
      flush()
      await Promise.resolve()
      flush()
    }
    await act(() => {})
    return {
      act,
      change: (edit) => act(() => setScene((draft) => void edit(draft))),
      unmount: () => act(unmount),
    }
  },
  async toHtml(scene) {
    const { renderToString } = await import('@solidjs/web')
    return renderToString(page(scene))
  },
}

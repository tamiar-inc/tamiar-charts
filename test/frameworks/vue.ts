import {
  createApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  reactive,
  ref,
  type VNode,
} from 'vue'
import { ChartProvider, LineChart } from '../../src/vue/index.ts'
import type { Framework, Scene } from './scene.ts'

const Counter = defineComponent(() => {
  const count = ref(0)
  return () => h('button', { class: 'counter', onClick: () => count.value++ }, count.value)
})

const page = ({ providers, charts }: Scene) =>
  providers.reduceRight<VNode[]>(
    (content, config) => [h(ChartProvider, config, () => content)],
    charts.map(({ props, hasCounter }) =>
      h(LineChart, props, hasCounter ? { actions: () => h(Counter) } : {}),
    ),
  )

export const vue: Framework = {
  async open(container, first, onServerHtml) {
    const scene = reactive(first) as Scene
    const app = (onServerHtml ? createSSRApp : createApp)({ render: () => page(scene) })
    app.mount(container)
    const act = async (cause: () => void) => {
      cause()
      await nextTick()
      // What was drawn may give actions another place.
      await nextTick()
    }
    await act(() => {})
    return {
      act,
      change: (edit) => act(() => edit(scene)),
      unmount: () => act(() => app.unmount()),
    }
  },
  async toHtml(scene) {
    const { renderToString } = await import('vue/server-renderer')
    return renderToString(createSSRApp({ render: () => page(scene) }))
  },
}

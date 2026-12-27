import { computed, defineComponent, inject, type InjectionKey, provide, type Ref, ref } from 'vue'
import { type ChartConfig, mergeConfigs } from '../core/config.ts'
import { snapshot } from './snapshot.ts'

const configKey: InjectionKey<Readonly<Ref<ChartConfig>>> = /* @__PURE__ */ Symbol('charts')

export const useConfig = () => inject(configKey, () => ref({}), true)

export type ChartProviderProps = ChartConfig

/** Sets language, words and colors of all charts inside. */
export const ChartProvider = /* @__PURE__ */ defineComponent(
  (props: ChartProviderProps, { slots }) => {
    const outer = useConfig()
    provide(
      configKey,
      computed(() => mergeConfigs(outer.value, snapshot(props))),
    )
    return () => slots.default?.()
  },
  { name: 'ChartProvider', props: ['locale', 'text', 'theme', 'mode'] },
)

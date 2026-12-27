import {
  type ComponentInternalInstance,
  computed,
  defineComponent,
  type DefineSetupFnComponent,
  getCurrentInstance,
  h,
  normalizeClass,
  normalizeStyle,
  onActivated,
  onBeforeUnmount,
  onBeforeUpdate,
  onDeactivated,
  onMounted,
  shallowRef,
  type SlotsType,
  Teleport,
  useId,
  watch,
} from 'vue'
import type { HostProps } from '../core/host-props.ts'
import { type ChartHost, createChart } from '../create-chart.ts'
import type { ChartComponent } from '../view/chart.ts'
import { chartProps } from './props.ts'
import { useConfig } from './provider.ts'
import { snapshot } from './snapshot.ts'

export type VueChart<Props extends object> = DefineSetupFnComponent<
  Props,
  {},
  SlotsType<{
    /** Placed at the top right, e.g. a menu. */
    actions?: () => unknown
  }>
>

/** Makes a chart a component of Vue. */
export function toVue<Props extends HostProps>(name: string, component: ChartComponent<Props>) {
  return defineComponent({
    name,
    props: chartProps,
    inheritAttrs: false,
    setup(props, { attrs, emit, slots }) {
      const config = useConfig()
      const idPrefix = useId()
      const attributes = scopesOf(getCurrentInstance()!)
      const container = shallowRef<HTMLElement>()
      const target = shallowRef<HTMLElement | null>(null)
      const setTarget = (node: HTMLElement | null) => (target.value = node)
      const hasActions = shallowRef(!!slots.actions)
      const given = computed((): [Props, ChartHost] => {
        const own = Object.entries(props).filter(([, value]) => value !== undefined)
        return [
          {
            ...Object.fromEntries(own.map(([key, value]) => [key, snapshot(value)])),
            className: normalizeClass([props.className, attrs.class]) || undefined,
            onSelect:
              (props.onSelect || attrs.onSelectOnce) &&
              ((selection: unknown) => emit('select', selection)),
          } as unknown as Props,
          {
            ...config.value,
            idPrefix,
            attributes,
            onActionsTarget: hasActions.value ? setTarget : null,
          },
        ]
      })
      const chart = createChart(component, ...given.value)
      // Only a server needs it. The browser keeps what is there, and Vue does not look at it.
      const markup = isServer() ? chart.prerender() : undefined

      let isShown = false
      const show = () => {
        if (!isShown) chart.mount(container.value!)
        isShown = true
      }
      // Vue removes the elements itself, maybe after a transition.
      const hide = () => {
        chart.pause()
        isShown = false
      }
      onMounted(show)
      onActivated(show)
      onDeactivated(hide)
      onBeforeUnmount(hide)
      onBeforeUpdate(() => (hasActions.value = !!slots.actions))
      watch(given, (next) => chart.update(...next), { flush: 'post' })

      // One root, for `v-show` and transitions. What is in the inner element is not Vue's.
      return () =>
        h('div', { ...outerProps(attrs), class: 'tc-host' }, [
          h('div', { ref: container, class: 'tc-host', innerHTML: markup }),
          target.value && slots.actions && h(Teleport, { to: target.value }, slots.actions()),
        ])
    },
  }) as unknown as VueChart<Props>
}

const isServer = () => typeof document === 'undefined'

/**
 * Listeners, and what `v-show` gives on a server. Nothing else that is no prop gets into the page:
 * a model may write any key into a spec, and Vue would run `innerHTML` or `onclick`.
 */
function outerProps(attrs: Record<string, unknown>): Record<string, unknown> {
  const listeners = Object.entries(attrs).filter(
    ([name, value]) =>
      /^on[A-Z]/.test(name) &&
      name !== 'onSelectOnce' &&
      [value].flat().every((listener) => typeof listener === 'function'),
  )
  const isHidden = isServer() && Object(normalizeStyle([attrs.style])).display === 'none'
  return { ...Object.fromEntries(listeners), ...(isHidden && { style: { display: 'none' } }) }
}

/** What scoped styles select by. Vue gives it to the root of a component, but a class is on the chart. */
function scopesOf(instance: ComponentInternalInstance): Record<string, string> {
  const { vnode, parent } = instance
  return {
    ...(parent?.subTree === vnode && scopesOf(parent)),
    ...(vnode.scopeId && { [vnode.scopeId]: '' }),
  }
}

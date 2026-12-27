import { dynamic, isServer, type JSX, Portal } from '@solidjs/web'
import {
  type Component,
  createComponent,
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  omit,
  onSettled,
} from 'solid-js'
import { classNameOf } from '../core/class-name.ts'
import type { HostProps } from '../core/host-props.ts'
import { type ChartHost, createChart } from '../create-chart.ts'
import type { ChartComponent } from '../view/chart.ts'
import { useConfig } from './provider.ts'
import { snapshot } from './snapshot.ts'

export type SolidProps<Props> = Props & {
  class?: JSX.ClassValue | undefined
  /** Placed at the top right, e.g. a menu. */
  actions?: JSX.Element
}

/**
 * Makes a chart a component of Solid. It has no JSX, because the output of its compiler is another
 * one for a server, for a browser, and for one that takes over the page of a server.
 */
export function toSolid<Props extends HostProps>(
  component: ChartComponent<Props>,
): Component<SolidProps<Props>> {
  return (given) => {
    const config = useConfig()
    const idPrefix = createUniqueId()
    const [target, setTarget] = createSignal<HTMLElement | null>(null, { ownedWrite: true })
    // Reading them makes their elements. A server does not send them, so not before all is taken over.
    const actions = createMemo(() => elementsOf(given.actions), {
      ssrSource: 'client',
      loadingValue: undefined,
    })
    const spec = omit(given, 'actions', 'children' as never)
    const chartProps = createMemo(() => {
      const { class: classes, ...props } = { ...spec } as unknown as SolidProps<Props>
      const className = classNameOf([props.className, classes]) || undefined
      return { ...snapshot(props), className } as unknown as Props
    })
    const chartHost = (): ChartHost => ({
      ...config(),
      idPrefix,
      onActionsTarget: actions() ? setTarget : null,
    })
    const chart = createChart(component, {} as Props, { idPrefix })
    let container!: HTMLElement
    const place = createComponent(
      dynamic(() => 'div'),
      {
        class: 'tc-host',
        ref: (node: HTMLElement) => (container = node),
        // Only a server needs it. The browser keeps what is there, and Solid does not look at it.
        get innerHTML() {
          if (!isServer) return undefined
          chart.update(chartProps(), chartHost())
          return chart.prerender()
        },
      },
    )
    // Before it is mounted, this only gives it the current props. No effect of a page, because only
    // what is read while rendering makes `Loading` wait for data.
    createRenderEffect(
      () => [chartProps(), chartHost()] as const,
      (next) => chart.update(...next),
    )
    onSettled(() => {
      chart.mount(container)
      // Solid removes the elements itself.
      return chart.pause
    })
    const placed = createMemo(() =>
      target() && actions()
        ? createComponent(Portal, {
            get mount() {
              return target()!
            },
            get children() {
              return actions()
            },
          })
        : null,
    )
    return [place, placed]
  }
}

/** A model may write any key into a spec, and data that is no element stops all of Solid. */
const elementsOf = (actions: JSX.Element) => (isData(actions) ? undefined : actions)

const isData = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(isData)
    : typeof value === 'object' &&
      value !== null &&
      Object.getPrototypeOf(value) === Object.prototype

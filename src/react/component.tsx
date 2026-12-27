import {
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { type ChartHost, createChart } from '../create-chart.ts'
import type { ChartComponent } from '../view/chart.ts'
import { ConfigContext } from './provider.tsx'

/** React 18 warns about layout effects on a server, where no effect runs anyway. */
const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

export type WithActions<Props> = Props & {
  /** Placed at the top right, e.g. a menu. */
  actions?: ReactNode
}

/** Makes a chart a component of React. */
export function toReact<Props extends object>(name: string, component: ChartComponent<Props>) {
  function ReactChart({ actions: given, ...rest }: WithActions<Props>): ReactElement {
    const actions = isNode(given) ? given : null
    const props = rest as unknown as Props
    const config = useContext(ConfigContext)
    const idPrefix = useId()
    const container = useRef<HTMLDivElement>(null)
    const [target, setTarget] = useState<HTMLElement | null>(null)
    const host: ChartHost = { ...config, idPrefix, onActionsTarget: actions ? setTarget : null }
    const [chart] = useState(() => createChart(component, props, host))
    // Only a server needs it. The browser keeps what is there, and React does not look at it.
    const [markup] = useState(() => ({
      __html: typeof document === 'undefined' ? chart.prerender() : '',
    }))

    // Before it is mounted, also again, this only gives it the current props.
    useBrowserLayoutEffect(() => chart.update(props, host))
    useBrowserLayoutEffect(() => {
      chart.mount(container.current!)
      // React does the same to hide a chart as to remove it, and it removes the elements itself.
      return chart.pause
    }, [chart])

    return (
      <>
        <div
          ref={container}
          className="tc-host"
          suppressHydrationWarning
          dangerouslySetInnerHTML={markup}
        />
        {target && createPortal(actions, target)}
      </>
    )
  }
  ReactChart.displayName = name
  return ReactChart
}

/** A model may write any key into a spec, and data that is no node stops all of React. */
const isNode = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null) return true
  if (Array.isArray(value)) return value.every(isNode)
  const { $$typeof, then } = value as { $$typeof?: unknown; then?: unknown }
  return typeof $$typeof === 'symbol' || typeof then === 'function' || Symbol.iterator in value
}

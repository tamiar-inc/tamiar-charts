import { act, type ReactNode, StrictMode, useState } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { ChartProvider, LineChart } from '../../src/react/index.ts'
import type { Framework, Scene } from './scene.ts'

function Counter() {
  const [count, setCount] = useState(0)
  return (
    <button type="button" className="counter" onClick={() => setCount(count + 1)}>
      {count}
    </button>
  )
}

const page = ({ providers, charts }: Scene): ReactNode =>
  providers.reduceRight<ReactNode>(
    (content, config) => <ChartProvider {...config}>{content}</ChartProvider>,
    charts.map(({ props, hasCounter }, index) => (
      <LineChart key={index} {...props} actions={hasCounter && <Counter />} />
    )),
  )

const copy = <Value,>(value: Value): Value =>
  Array.isArray(value)
    ? (value.map(copy) as Value)
    : value && typeof value === 'object'
      ? (Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)])) as Value)
      : value

export const react: Framework = {
  strayKeys: { onSelect: 'stray()' },
  async open(container, first, onServerHtml) {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    let scene = first
    const tree = () => <StrictMode>{page(scene)}</StrictMode>
    const root = onServerHtml
      ? await act(async () => hydrateRoot(container, tree()))
      : createRoot(container)
    if (!onServerHtml) await act(async () => root.render(tree()))
    return {
      change: (edit) => {
        scene = copy(scene)
        edit(scene)
        return act(async () => root.render(tree()))
      },
      act: (cause) => act(async () => cause()),
      unmount: () => act(async () => root.unmount()),
    }
  },
  async toHtml(scene) {
    const { renderToString } = await import('react-dom/server')
    return renderToString(<StrictMode>{page(scene)}</StrictMode>)
  },
}

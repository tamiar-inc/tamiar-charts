// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'bun:test'
import { stories } from '../demo/stories.ts'
import { random } from '../demo/story.ts'
import { Chart, type ChartProps } from '../src/react/index.ts'
import { validate } from '../src/schema/index.ts'
import { recordedContext } from './recorded-canvas.ts'

const odd = [null, -1, 0, 1e-300, 1e300, 1.5, '', 'x', [], {}, true, NaN, '2026-01-01', '__proto__']

/** A copy with one to three values that are odd, or gone. */
function spoil(spec: object, next: () => number): ChartProps {
  const pick = <Item,>(list: readonly Item[]) => list[Math.floor(next() * list.length)]!
  const copy = structuredClone(spec)
  for (let count = 0; count < 1 + next() * 2; count++) {
    let at = copy as Record<string, unknown>
    for (;;) {
      const keys = Object.keys(at).filter((key) => key !== 'type')
      if (keys.length === 0) break
      const key = pick(keys)
      const value = at[key]
      if (typeof value === 'object' && value !== null && next() < 0.8) {
        at = value as typeof at
      } else {
        if (next() < 0.7) at[key] = pick(odd)
        else if (Array.isArray(at)) at.splice(Number(key), 1)
        else delete at[key]
        break
      }
    }
  }
  return copy as ChartProps
}

test('spoiled specs never throw or draw nonsense, and every error says how to fix it', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
  const { context, drawn } = recordedContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  const logged = vi.spyOn(console, 'error')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const next = random(11)

  for (const { chart } of Object.values(stories).flatMap((list) => list.slice(0, 2))) {
    for (let round = 0; round < 40; round++) {
      const spec = spoil(chart, next)
      const about = JSON.stringify(spec).slice(0, 2000)
      const result = validate(spec)
      await act(async () => root.render(<Chart {...spec} loading={next() < 0.3} />))
      const alert = container.querySelector('[role=alert]')?.textContent ?? ''
      expect(alert, about).toMatch(/^(This chart cannot be drawn.+)?$/)
      if (result.ok) expect(alert, about).toBe('')
      else {
        for (const { fix } of result.errors) expect(fix, about).toMatch(/^(?!Invalid).+/)
      }
      for (const { steps, transform } of drawn.splice(0)) {
        const numbers = [...(steps as unknown[]).flat(2), ...transform]
        expect(numbers.every((step) => typeof step === 'string' || Number.isFinite(step))).toBe(
          true,
        )
      }
      if (!alert) expect(container.innerHTML, about).not.toMatch(/NaN|Infinity/)
    }
  }
  expect(logged).not.toHaveBeenCalled()
  await act(async () => root.unmount())
})

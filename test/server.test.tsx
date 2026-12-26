import { useLayoutEffect } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { stories } from '../demo/stories.ts'
import { Chart } from '../src/index.ts'

vi.mock('react', async (load) => {
  const react = await load<typeof import('react')>()
  return { ...react, useLayoutEffect: vi.fn(react.useLayoutEffect) }
})

test('renders without a browser, and without the layout effects React 18 warns about', () => {
  expect(typeof document).toBe('undefined')
  for (const { name, chart } of Object.values(stories).flat()) {
    expect(renderToString(<Chart {...chart} />), `${chart.type}: ${name}`).toContain('<figure')
  }
  expect(useLayoutEffect).not.toHaveBeenCalled()
})

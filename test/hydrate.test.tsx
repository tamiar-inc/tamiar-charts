import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { builtinEnvironments } from 'vitest/runtime'
import { LineChart } from '../src/react/index.ts'

const props = {
  title: 'Visits',
  theme: { color1: { light: '#123456', dark: '#abcdef' }, border: '#ccc' } as const,
  mode: 'dark' as const,
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
}

expect(typeof document).toBe('undefined')
const html = renderToString(<LineChart {...props} />)

// From here on there is a browser, with modules of its own.
beforeAll(async () => {
  const { teardown } = await builtinEnvironments['happy-dom'].setup(globalThis, {})
  vi.resetModules()
  return () => teardown(globalThis)
})

afterEach(() => vi.restoreAllMocks())

test('the page from a server is taken over without a mismatch', async () => {
  const { act } = await import('react')
  const { hydrateRoot } = await import('react-dom/client')
  const { LineChart } = await import('../src/react/index.ts')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
  const logged = vi.spyOn(console, 'error')
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = html
  expect(container.querySelector('noscript')).not.toBeNull()
  const figure = container.querySelector('figure')!
  const root = await act(async () => hydrateRoot(container, <LineChart {...props} />))
  expect(container.querySelector('canvas')).not.toBeNull()
  expect(container.querySelector('noscript')).toBeNull()
  expect(container.querySelector('figure')).toBe(figure)
  const title = container.querySelector('.tc-title')!
  expect(title.id).toBe(figure.getAttribute('aria-labelledby'))
  expect(html).toContain(`id="${title.id}"`)
  expect(logged).not.toHaveBeenCalled()
  await act(async () => root.unmount())
})

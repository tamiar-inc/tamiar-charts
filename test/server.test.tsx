import { Window } from 'happy-dom'
import { useLayoutEffect } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString as renderVue } from 'vue/server-renderer'
import { createDemoLibrary } from '../demo/openui/library.tsx'
import { stories } from '../demo/stories.ts'
import { Chart, LineChart, NumberChart } from '../src/react/index.ts'
import { ChartRenderer } from '../src/openui/index.ts'
import { Chart as VueChart } from '../src/vue/index.ts'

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

test('a server sends the same charts for Vue', async () => {
  const figure = (html: string) =>
    /<figure.*<\/figure>/s.exec(html)![0].replaceAll(/(?:v-\d+|_R_\w*_)(?=-)/g, 'id')
  for (const { name, chart } of Object.values(stories).flat()) {
    const html = await renderVue(createSSRApp(VueChart, { ...chart }))
    const expected = renderToString(<Chart {...chart} />)
    expect(figure(html), `${chart.type}: ${name}`).toBe(figure(expected))
  }
})

test('a server sends the title, summary, legend and data', () => {
  const basic = {
    x: ['Mon', 'Tue', 'Wed'],
    series: [
      { name: 'Web', values: [1, null, 3] },
      { name: 'App', values: [4, 5, 6] },
    ],
  }
  const html = renderToString(<LineChart {...basic} title="Visits" />)
  expect(html).toContain('min-height:320px')
  expect(html).not.toContain('<canvas')
  const page = new new Window().DOMParser().parseFromString(html, 'text/html')
  const read = (selector: string) =>
    [...page.querySelectorAll(selector)].map((node) => node.textContent)
  expect(read('.tc-title')).toEqual(['Visits'])
  expect(read('.tc-legend li')).toEqual(['Web', 'App'])
  expect(read('.tc-hidden')[0]).toMatch(/^Line chart\. Mon – Wed\. Web: from 1 to 3/)
  expect(html).toMatch(/<noscript>.*<th scope="row" title="Tue">Tue<\/th><td>–<\/td><td>5<\/td>/)

  const number = renderToString(<NumberChart value={3} trend={[1, 3]} x={['a', 'b']} />)
  expect(number).toMatch(/Low 1 · High 3/)
  expect(number).toMatch(/<noscript>.*<th scope="row" title="b">b<\/th><td>3<\/td>/)
})

test('a server sends the finished charts', () => {
  const text = `root = Stack([chart])
chart = PieChart("Plans", "number", [{label: "Pro", value: 3}])`
  const page = renderToString(<ChartRenderer library={createDemoLibrary()} response={text} />)
  expect(page).toContain('Plans')
  expect(page).toContain('Pro')
})

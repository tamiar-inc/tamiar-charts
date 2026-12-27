import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'
import { mergeThemes, type Theme, themeStyle } from '../src/core/theme.ts'
import { createChart, LineChart, NumberChart } from '../src/index.ts'
import {
  ChartProvider,
  type ChartProviderProps,
  LineChart as ReactLineChart,
} from '../src/react/index.ts'
import { jsonSchema, validate } from '../src/schema/index.ts'
import { classic } from '../src/themes/index.ts'

const line = { x: ['a', 'b'], series: [{ name: 's', values: [1, 2] }] }

/** The style of the chart in the HTML of a server. */
const styleOf = (html: string): Record<string, string> =>
  Object.fromEntries(
    / style="([^"]*)"/
      .exec(html)![1]!
      .split(';')
      .map((rule) => rule.split(/:(.*)/) as [string, string]),
  )

test('a wrong token or color does not compile', () => {
  const themes: Theme[] = [
    { color1: '#fff', muted: { light: '#111', dark: '#eee' } },
    // @ts-expect-error -- no such token
    { color9: '#fff' },
    // @ts-expect-error -- not hex
    { color1: 'red' },
    // @ts-expect-error -- not hex
    { color1: 'var(--brand)' },
    // @ts-expect-error -- light only
    { color1: { light: '#fff' } },
  ]
  // What is no color anyway counts as not set, also in the HTML of a server.
  const wrong = [
    { color1: 'red;top:0' },
    { color1: { light: '#fff' } },
    { color1: undefined },
    null,
  ]
  const { color1 } = classic
  for (const theme of [...themes.slice(1), ...wrong] as Theme[]) {
    const html = createChart(LineChart, line, { theme }).prerender()
    expect(styleOf(html)['--tc-c1']).toBe(`light-dark(${color1.light}, ${color1.dark})`)
    expect(html).not.toMatch(/top:0|--tc-c9|undefined/)
  }
})

test('colors for both modes are light-dark(), and only what is set replaces a default', () => {
  const style = themeStyle({ color1: { light: '#111', dark: '#eee' }, bad: '#f00' }, undefined)
  expect(style).toMatchObject({ '--tc-c1': 'light-dark(#111, #eee)', '--tc-bad': '#f00' })
  expect(style['color-scheme']).toBeUndefined()
  expect(Object.keys(style).filter((name) => /-(bg|fg|ink|dim|rule|surface)$/.test(name))).toEqual(
    [],
  )
  // What lies over a chart has its background and text, unless it has a surface of its own.
  const own: Theme = { background: '#222', foreground: '#ddd' }
  expect(themeStyle(own, 'dark')).toMatchObject({
    'color-scheme': 'dark',
    '--tc-bg': '#222',
    '--tc-surface': '#222',
    '--tc-ground': '#222',
    '--tc-fg': '#ddd',
    '--tc-ink': '#ddd',
    '--tc-mark': '#ddd',
  })
  expect(themeStyle({ ...own, surface: '#333' }, 'system')).toMatchObject({
    'color-scheme': 'light dark',
    '--tc-ground': '#222',
    '--tc-surface': '#333',
  })
  expect(mergeThemes({ color1: '#111', color2: '#222' }, { color2: '#333' })).toEqual({
    color1: '#111',
    color2: '#333',
  })
})

test('chart, inner and outer provider and the default set each token, and the mode', () => {
  const outer: ChartProviderProps = {
    theme: { color1: '#aaa', color2: '#aaa', color3: '#aaa' },
    mode: 'light',
  }
  const inner: ChartProviderProps = { theme: { color1: '#bbb', color2: '#bbb' }, mode: 'dark' }
  const show = (own: object, innerProps = inner) =>
    styleOf(
      renderToString(
        <ChartProvider {...outer}>
          <ChartProvider {...innerProps}>
            <ReactLineChart {...line} {...own} />
          </ChartProvider>
        </ChartProvider>,
      ),
    )
  expect(show({ theme: { color1: '#ccc' }, mode: 'system' })).toMatchObject({
    'color-scheme': 'light dark',
    '--tc-c1': '#ccc',
    '--tc-c2': '#bbb',
    '--tc-c3': '#aaa',
    '--tc-c4': `light-dark(${classic.color4.light}, ${classic.color4.dark})`,
  })
  expect(show({})['color-scheme']).toBe('dark')
  // Each on its own.
  expect(show({}, { theme: { color1: '#bbb' } })).toMatchObject({
    'color-scheme': 'light',
    '--tc-c1': '#bbb',
  })
})

test('without a framework, and in place of a chart too', () => {
  const host = { theme: { color1: '#aaa' }, mode: 'dark' } as const
  const charts = [
    createChart(NumberChart, { value: 1 }, host),
    createChart(NumberChart, { value: 1, error: 'Broken' }, host),
    createChart(NumberChart, { value: 1, theme: host.theme, mode: 'dark' }),
  ]
  for (const chart of charts) {
    expect(styleOf(chart.prerender())).toMatchObject({ 'color-scheme': 'dark', '--tc-c1': '#aaa' })
  }
})

test('a spec knows neither theme nor mode', () => {
  const result = validate({ type: 'line', ...line, theme: { color1: '#aaa' }, mode: 'dark' })
  expect(result.ok ? [] : result.errors.map(({ path }) => path)).toEqual(['theme', 'mode'])
  expect(JSON.stringify(jsonSchema())).not.toMatch(/"(theme|mode)"/)
})

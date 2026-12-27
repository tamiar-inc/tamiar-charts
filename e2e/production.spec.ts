import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { build, preview, type PreviewServer } from 'vite'
import { BLUE, barColor, DARK_BLUE } from './pixels.ts'

/*
 * An app with the packed package, built by Vite with its defaults. Its CSS is rewritten for older
 * browsers there, which the dev server does not do.
 */

type Scheme = 'light' | 'dark'
type Host = { html?: string; css?: string; scheme: (system: Scheme) => Scheme }

/** Where a page says its color scheme, and which one its charts have to use. */
const hosts: Record<string, Host> = {
  'both in its CSS': { css: ':root { color-scheme: light dark }', scheme: (system) => system },
  'dark in its CSS': { css: ':root { color-scheme: dark }', scheme: () => 'dark' },
  'light in its CSS': { css: ':root { color-scheme: light }', scheme: () => 'light' },
  'both inline': { html: 'style="color-scheme: light dark"', scheme: (system) => system },
  'dark inline': { html: 'style="color-scheme: dark"', scheme: () => 'dark' },
  'dark by a class': {
    html: 'class="dark"',
    css: '.dark { color-scheme: dark }',
    scheme: () => 'dark',
  },
  'dark by a class that is off': { css: '.dark { color-scheme: dark }', scheme: () => 'light' },
  none: { scheme: () => 'light' },
}
const pages = new Map(Object.keys(hosts).map((name) => [name, name.replaceAll(' ', '-')]))

const script = `
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { BarChart, TreeChart } from '@tamiar/charts/react'
import '@tamiar/charts/styles.css'

const show = (chart, props) =>
  createRoot(document.body.appendChild(document.createElement('div'))).render(
    createElement(chart, props),
  )
const bars = { x: ['up', 'down'], series: [{ name: 's', values: [5, -5] }] }
show(BarChart, { ...bars, title: 'Bars' })
show(BarChart, { ...bars, title: 'theme', theme: { color1: { light: '#010203', dark: '#fdfeff' } } })
for (const mode of ['light', 'dark', 'system']) show(BarChart, { ...bars, title: mode, mode })
show(TreeChart, {
  nodes: [
    { id: 'a', label: 'All', value: 3, status: 'good' },
    { id: 'b', label: 'Part', value: 1, status: 'warning' },
    { id: 'c', label: 'Rest', value: 2, status: 'bad' },
  ],
  links: [
    { source: 'b', target: 'a', kind: 'component' },
    { source: 'c', target: 'a', kind: 'component' },
  ],
})
`

/** A chart for a server, and the browser that takes it over. */
const shared = `
import { createElement } from 'react'
import { ChartProvider, LineChart } from '@tamiar/charts/react'

const theme = { color1: { light: '#010203', dark: '#fdfeff' }, border: '#8b8b94' }
const chart = createElement(LineChart, {
  title: 'Visits',
  x: ['a', 'b'],
  series: [{ name: 'Web', values: [1, 2] }, { name: 'App', values: [2, 1] }],
})
export const tree = createElement(ChartProvider, { theme }, chart)
`

let app: string
let server: PreviewServer
let url: string

test.beforeAll(async () => {
  test.setTimeout(120_000)
  app = mkdtempSync(join(tmpdir(), 'tamiar-charts-'))
  const install = (name: string) => {
    const place = join(app, 'node_modules', name)
    mkdirSync(dirname(place), { recursive: true })
    symlinkSync(resolve('node_modules', name), place)
  }
  // Packing builds dist first.
  execFileSync('bun', ['pm', 'pack', '--destination', app], { stdio: 'pipe' })
  const packed = readdirSync(app).find((name) => name.endsWith('.tgz'))!
  const own = join(app, 'node_modules/@tamiar/charts')
  mkdirSync(own, { recursive: true })
  execFileSync('tar', ['-xzf', join(app, packed), '--strip-components=1', '-C', own])
  const { dependencies } = JSON.parse(readFileSync(join(own, 'package.json'), 'utf8')) as {
    dependencies: object
  }
  ;['react', 'react-dom', ...Object.keys(dependencies)].forEach(install)

  writeFileSync(join(app, 'main.js'), script)
  for (const [name, { html = '', css = '' }] of Object.entries(hosts)) {
    const page = pages.get(name)!
    writeFileSync(join(app, `${page}.css`), css)
    writeFileSync(
      join(app, `${page}.html`),
      `<!doctype html><html ${html}><link rel="stylesheet" href="./${page}.css" />
      <body><script type="module" src="./main.js"></script></body></html>`,
    )
  }
  writeFileSync(join(app, 'shared.js'), shared)
  writeFileSync(
    join(app, 'server.js'),
    `import { renderToString } from 'react-dom/server'
    import { tree } from './shared.js'
    process.stdout.write(renderToString(tree))`,
  )
  writeFileSync(
    join(app, 'hydrate.js'),
    `import { hydrateRoot } from 'react-dom/client'
    import '@tamiar/charts/styles.css'
    import { tree } from './shared.js'
    hydrateRoot(document.querySelector('#root'), tree)`,
  )
  const html = execFileSync('bun', ['server.js'], { cwd: app, encoding: 'utf8' })
  writeFileSync(
    join(app, 'server.html'),
    `<!doctype html><html style="color-scheme: light dark">
    <body><div id="root">${html}</div><script type="module" src="./hydrate.js"></script></body></html>`,
  )
  const options = { root: app, configFile: false, logLevel: 'error' } as const
  const input = [...pages.values(), 'server'].map((page) => join(app, `${page}.html`))
  await build({ ...options, build: { rolldownOptions: { input } } })
  server = await preview({ ...options, preview: { port: 0 } })
  url = server.resolvedUrls!.local[0]!
})

test.afterAll(async () => {
  await server?.close()
  rmSync(app, { recursive: true })
})

for (const [name, { scheme }] of Object.entries(hosts)) {
  for (const system of ['light', 'dark'] as const) {
    test(`a production build has its colors: color scheme ${name}, system ${system}`, async ({
      page,
    }) => {
      const isDark = scheme(system) === 'dark'
      await page.emulateMedia({ colorScheme: system })
      await page.goto(`${url}${pages.get(name)}.html`)
      await expect(page.locator('canvas').first()).toBeVisible()
      expect(await barColor(page)).toEqual(isDark ? DARK_BLUE : BLUE)
      const [title, ...statuses] = await page
        .locator('.tc-title, .tc-good, .tc-warning, .tc-bad')
        .evaluateAll((all) => all.map((node) => getComputedStyle(node).color))
      const [red] = title!.match(/\d+/)!
      expect(Number(red) > 128, title).toBe(isDark)
      // One that is not valid is that of the text around.
      expect(new Set([title, ...statuses]).size).toBe(4)

      const axis = page.locator('.tc-axis text').first()
      expect(await axis.evaluate((node) => getComputedStyle(node).fill)).toMatch(/ 0\.65\)$/)

      const own = isDark ? [253, 254, 255] : [1, 2, 3]
      const others = {
        theme: own,
        light: BLUE,
        dark: DARK_BLUE,
        system: system === 'dark' ? DARK_BLUE : BLUE,
      }
      for (const [name, color] of Object.entries(others)) {
        const chart = page
          .locator('.tc-host')
          .filter({ has: page.getByText(name, { exact: true }) })
        await chart.scrollIntoViewIfNeeded()
        await expect.poll(() => barColor(chart), name).toEqual(color)
      }
    })
  }
}

for (const system of ['light', 'dark'] as const) {
  test(`HTML of a server has its colors before scripts run, system ${system}`, async ({
    browser,
  }) => {
    const color = system === 'dark' ? 'rgb(253, 254, 255)' : 'rgb(1, 2, 3)'
    const key = '.tc-key path:nth-child(2)'
    const look = async (javaScriptEnabled: boolean) => {
      const page = await browser.newPage({ colorScheme: system, javaScriptEnabled })
      const errors: string[] = []
      page.on('console', ({ text, type }) => type() !== 'log' && errors.push(text()))
      page.on('pageerror', (error) => errors.push(error.message))
      // Every color the key has in any frame.
      await page.addInitScript((key) => {
        const seen = new Set<string>()
        Object.assign(window, { seen })
        const watch = () => {
          const node = document.querySelector(key)
          if (node && document.styleSheets.length > 0) seen.add(getComputedStyle(node).fill)
          requestAnimationFrame(watch)
        }
        watch()
      }, key)
      await page.goto(`${url}server.html`)
      return { page, errors }
    }
    const still = await look(false)
    expect(
      await still.page
        .locator(key)
        .first()
        .evaluate((node) => getComputedStyle(node).fill),
    ).toBe(color)

    const { page, errors } = await look(true)
    await expect(page.locator('canvas')).toBeVisible()
    const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])
    expect(seen).toEqual([color])
    expect(errors).toEqual([])
    await Promise.all([still.page.close(), page.close()])
  })
}

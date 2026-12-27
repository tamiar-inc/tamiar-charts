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
show(BarChart, { title: 'Bars', x: ['up', 'down'], series: [{ name: 's', values: [5, -5] }] })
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
  const options = { root: app, configFile: false, logLevel: 'error' } as const
  const input = [...pages.values()].map((page) => join(app, `${page}.html`))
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
    })
  }
}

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
import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import vue from '@vitejs/plugin-vue'
import { build, type PluginOption, preview, type PreviewServer } from 'vite'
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

/** The charts of a page, with the name of the component of each. */
const charts = `
const bars = { x: ['up', 'down'], series: [{ name: 's', values: [5, -5] }] }
const theme = { color1: { light: '#010203', dark: '#fdfeff' } }
export const charts = [
  ['BarChart', { ...bars, title: 'Bars' }],
  ['BarChart', { ...bars, title: 'theme', theme }],
  ...['light', 'dark', 'system'].map((mode) => ['BarChart', { ...bars, title: mode, mode }]),
  ['TreeChart', {
    nodes: [
      { id: 'a', label: 'All', value: 3, status: 'good' },
      { id: 'b', label: 'Part', value: 1, status: 'warning' },
      { id: 'c', label: 'Rest', value: 2, status: 'bad' },
    ],
    links: [
      { source: 'b', target: 'a', kind: 'component' },
      { source: 'c', target: 'a', kind: 'component' },
    ],
  }],
]
/** For a server, and the browser that takes it over. */
export const served = {
  title: 'Visits',
  x: ['a', 'b'],
  series: [{ name: 'Web', values: [1, 2] }, { name: 'App', values: [2, 1] }],
}
export const servedTheme = { ...theme, border: '#8b8b94' }
`

type AppOfFramework = {
  /** What is installed besides the package. */
  packages: string[]
  plugins?: PluginOption[]
  define?: Record<string, unknown>
  /** main.js shows `charts`, server.js gives HTML, maybe with a `head`, and hydrate.js takes it over. */
  files: Record<string, string>
}

const frameworks: Record<string, AppOfFramework> = {
  react: {
    packages: ['react', 'react-dom'],
    files: {
      'main.js': `
        import { createElement } from 'react'
        import { createRoot } from 'react-dom/client'
        import { BarChart, TreeChart } from '@tamiar/charts/react'
        import '@tamiar/charts/styles.css'
        import { charts } from './charts.js'
        const all = { BarChart, TreeChart }
        createRoot(document.querySelector('#root')).render(
          charts.map(([name, props], key) => createElement('div', { key }, createElement(all[name], props))),
        )`,
      'tree.js': `
        import { createElement } from 'react'
        import { ChartProvider, LineChart } from '@tamiar/charts/react'
        import { served, servedTheme } from './charts.js'
        export const tree = createElement(
          ChartProvider,
          { theme: servedTheme },
          createElement(LineChart, { ...served, actions: createElement('button', null, 'Menu') }),
        )`,
      'server.js': `
        import { renderToString } from 'react-dom/server'
        import { tree } from './tree.js'
        export default () => renderToString(tree)`,
      'hydrate.js': `
        import { hydrateRoot } from 'react-dom/client'
        import '@tamiar/charts/styles.css'
        import { tree } from './tree.js'
        hydrateRoot(document.querySelector('#root'), tree)`,
    },
  },
  vue: {
    packages: ['vue'],
    plugins: [vue()],
    define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true },
    files: {
      'app.vue': `
        <script setup>
        import { BarChart, TreeChart } from '@tamiar/charts/vue'
        import { charts } from './charts.js'
        const all = { BarChart, TreeChart }
        </script>
        <template>
          <div v-for="[name, props] in charts"><component :is="all[name]" v-bind="props" /></div>
        </template>`,
      'main.js': `
        import { createApp } from 'vue'
        import '@tamiar/charts/styles.css'
        import App from './app.vue'
        createApp(App).mount('#root')`,
      'served.vue': `
        <script setup>
        import { ref } from 'vue'
        import { ChartProvider, LineChart } from '@tamiar/charts/vue'
        import { served, servedTheme } from './charts.js'
        const isShown = ref(false)
        </script>
        <template>
          <ChartProvider :theme="servedTheme">
            <LineChart v-bind="served" class="visits">
              <template #actions><button type="button">Menu</button></template>
            </LineChart>
          </ChartProvider>
          <!-- Not in the provider, where Vue itself hides it on a server. -->
          <LineChart v-show="isShown" v-bind="served" title="Tab" />
          <button type="button" @click="isShown = !isShown">Toggle</button>
        </template>
        <style scoped>
        .visits { margin-top: 7px }
        </style>`,
      'server.js': `
        import { createSSRApp } from 'vue'
        import { renderToString } from 'vue/server-renderer'
        import App from './served.vue'
        export default () => renderToString(createSSRApp(App))`,
      'hydrate.js': `
        import { createSSRApp } from 'vue'
        import '@tamiar/charts/styles.css'
        import App from './served.vue'
        createSSRApp(App).mount('#root')`,
    },
  },
  svelte: {
    packages: ['svelte'],
    plugins: [svelte({ configFile: false })],
    files: {
      'app.svelte': `
        <script>
          import { BarChart, TreeChart } from '@tamiar/charts/svelte'
          import { charts } from './charts.js'
          const all = { BarChart, TreeChart }
        </script>
        {#each charts as [name, props]}
          {@const One = all[name]}
          <div><One {...props} /></div>
        {/each}`,
      'main.js': `
        import { mount } from 'svelte'
        import '@tamiar/charts/styles.css'
        import App from './app.svelte'
        mount(App, { target: document.querySelector('#root') })`,
      'served.svelte': `
        <script>
          import { ChartProvider, LineChart } from '@tamiar/charts/svelte'
          import { served, servedTheme } from './charts.js'
        </script>
        <ChartProvider theme={servedTheme}>
          <LineChart {...served}>
            {#snippet actions()}<button type="button">Menu</button>{/snippet}
          </LineChart>
        </ChartProvider>`,
      'server.js': `
        import { render } from 'svelte/server'
        import App from './served.svelte'
        export default () => render(App).body`,
      'hydrate.js': `
        import { hydrate } from 'svelte'
        import '@tamiar/charts/styles.css'
        import App from './served.svelte'
        hydrate(App, { target: document.querySelector('#root'), recover: false })`,
    },
  },
  solid: {
    packages: ['solid-js', '@solidjs/web'],
    plugins: [solid({ ssr: true })],
    files: {
      'app.jsx': `
        import { For } from 'solid-js'
        import { BarChart, TreeChart } from '@tamiar/charts/solid'
        import { charts } from './charts.js'
        const all = { BarChart, TreeChart }
        export default () => (
          <For each={charts}>
            {([name, props]) => {
              const One = all[name]
              return <div><One {...props} /></div>
            }}
          </For>
        )`,
      'main.js': `
        import { render } from '@solidjs/web'
        import '@tamiar/charts/styles.css'
        import App from './app.jsx'
        render(App, document.querySelector('#root'))`,
      'served.jsx': `
        import { ChartProvider, LineChart } from '@tamiar/charts/solid'
        import { served, servedTheme } from './charts.js'
        export default () => (
          <ChartProvider theme={servedTheme}>
            <LineChart {...served} actions={<button type="button">Menu</button>} />
          </ChartProvider>
        )`,
      'server.js': `
        import { generateHydrationScript, renderToString } from '@solidjs/web'
        import App from './served.jsx'
        export const head = generateHydrationScript()
        export default () => renderToString(App)`,
      'hydrate.js': `
        import { hydrate } from '@solidjs/web'
        import '@tamiar/charts/styles.css'
        import App from './served.jsx'
        hydrate(App, document.querySelector('#root'))`,
    },
  },
}

/** Installs the packed package, builds the pages with Vite, and serves them. */
async function serve({ packages, plugins, define, files }: AppOfFramework, app: string) {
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
  ;[...packages, ...Object.keys(dependencies)].forEach(install)

  const write = (name: string, text: string) => writeFileSync(join(app, name), text)
  // By the dependencies, Svelte finds what has to be compiled.
  write('package.json', '{ "type": "module", "dependencies": { "@tamiar/charts": "*" } }')
  write('charts.js', charts)
  for (const [name, code] of Object.entries(files)) write(name, code)
  for (const [name, { html = '', css = '' }] of Object.entries(hosts)) {
    const page = pages.get(name)!
    write(`${page}.css`, css)
    write(
      `${page}.html`,
      `<!doctype html><html ${html}><link rel="stylesheet" href="./${page}.css" />
      <body><div id="root"></div><script type="module" src="./main.js"></script></body></html>`,
    )
  }

  const options = {
    root: app,
    configFile: false,
    logLevel: 'error',
    ...(plugins && { plugins }),
    ...(define && { define }),
  } as const
  await build({ ...options, build: { ssr: 'server.js', outDir: 'server' } })
  write(
    'print.js',
    `import * as server from './server/server.js'
    process.stdout.write(JSON.stringify([server.head ?? '', await server.default()]))`,
  )
  const [head, html] = JSON.parse(
    execFileSync('bun', ['print.js'], { cwd: app, encoding: 'utf8' }),
  ) as [string, string]
  write(
    'server.html',
    `<!doctype html><html style="color-scheme: light dark"><head>${head}</head>
    <body><div id="root">${html}</div><script type="module" src="./hydrate.js"></script></body></html>`,
  )
  const input = [...pages.values(), 'server'].map((page) => join(app, `${page}.html`))
  await build({ ...options, build: { rolldownOptions: { input } } })
  return preview({ ...options, preview: { port: 0 } })
}

for (const [framework, app] of Object.entries(frameworks)) {
  test.describe(framework, () => {
    let folder: string
    let server: PreviewServer
    let url: string

    test.beforeAll(async () => {
      test.setTimeout(120_000)
      folder = mkdtempSync(join(tmpdir(), 'tamiar-charts-'))
      server = await serve(app, folder)
      url = server.resolvedUrls!.local[0]!
    })

    test.afterAll(async () => {
      await server?.close()
      rmSync(folder, { recursive: true })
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
            const chart = page.locator('.tc').filter({ has: page.getByText(name, { exact: true }) })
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
          page.on('console', (message) => message.type() !== 'log' && errors.push(message.text()))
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

        if (framework === 'vue') {
          const chart = still.page.locator('.visits')
          expect(await chart.evaluate((node) => getComputedStyle(node).marginTop)).toBe('7px')
          await expect(still.page.getByText('Tab')).toBeHidden()
        }

        const { page, errors } = await look(true)
        await expect(page.locator('canvas')).toBeVisible()
        await expect(page.locator('.tc-actions button')).toHaveText('Menu')
        const seen = await page.evaluate(() => [
          ...(window as unknown as { seen: Set<string> }).seen,
        ])
        expect(seen).toEqual([color])
        if (framework === 'vue') {
          const tab = page.locator('figure').filter({ hasText: 'Tab' })
          await expect(tab).toBeHidden()
          await page.getByText('Toggle').click()
          await expect(tab.locator('canvas')).toBeVisible()
          await page.getByText('Toggle').click()
          await expect(tab).toBeHidden()
        }
        expect(errors).toEqual([])
        await Promise.all([still.page.close(), page.close()])
      })
    }
  })
}

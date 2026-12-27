import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { build, type PluginOption, preview } from 'vite'
import { installPacked } from './install-packed.ts'

/** Runs the examples of README.md as they are, in apps with the packed package. */

const [start, ...sections] = readFileSync('README.md', 'utf8').split(/^## /m)

function example(language: string, heading?: string): string {
  const section = heading ? sections.find((text) => text.startsWith(`${heading}\n`)) : start
  const code = new RegExp(`^\`\`\`${language}\n([\\s\\S]+?)^\`\`\`$`, 'm').exec(section ?? '')?.[1]
  if (!code) throw new Error(`README.md has no ${language} under ${heading ?? 'its title'}`)
  return code
}

type App = { packages: string[]; plugins: PluginOption[]; files: Record<string, string> }

const inJsx = (render: string) => `
  import { Revenue as First } from './first.tsx'
  import { Revenue as Second } from './second.tsx'
  ${render}`

const apps: Record<string, App> = {
  React: {
    packages: ['react', 'react-dom'],
    plugins: [react()],
    files: {
      'first.tsx': example('tsx'),
      'second.tsx': example('tsx', 'React'),
      'main.tsx': inJsx(`
        import { createRoot } from 'react-dom/client'
        createRoot(document.querySelector('#root')!).render(<><First /><Second mode="light" /></>)`),
    },
  },
  Vue: {
    packages: ['vue'],
    plugins: [vue()],
    files: {
      'first.vue': example('vue'),
      'second.vue': example('vue', 'Vue'),
      'main.tsx': `
        import { createApp, h } from 'vue'
        import First from './first.vue'
        import Second from './second.vue'
        createApp(() => [h(First), h(Second)]).mount('#root')`,
    },
  },
  Svelte: {
    packages: ['svelte'],
    plugins: [svelte({ configFile: false })],
    files: {
      'first.svelte': example('svelte'),
      'second.svelte': example('svelte', 'Svelte'),
      'main.tsx': `
        import { mount } from 'svelte'
        import First from './first.svelte'
        import Second from './second.svelte'
        for (const App of [First, Second]) mount(App, { target: document.querySelector('#root')! })`,
    },
  },
  Solid: {
    packages: ['solid-js', '@solidjs/web'],
    plugins: [solid()],
    files: {
      // The text says that only the import differs.
      'first.tsx': example('tsx').replace('@tamiar/charts/react', '@tamiar/charts/solid'),
      'second.tsx': example('tsx', 'Solid'),
      'main.tsx': inJsx(`
        import { render } from '@solidjs/web'
        render(() => <><First /><Second mode="light" /></>, document.querySelector('#root')!)`),
    },
  },
  'no framework': {
    packages: [],
    plugins: [],
    files: { 'main.tsx': example('ts') },
  },
}

const readTable = async (page: Page, title: string) => {
  const chart = page.locator('figure').filter({ hasText: title })
  await expect(chart.locator('canvas')).toBeVisible()
  await chart.locator('.tc-tool').click()
  return chart.locator('tbody tr').allInnerTexts()
}

for (const [name, { packages, plugins, files }] of Object.entries(apps)) {
  test(`the examples for ${name} run`, async ({ page }) => {
    test.setTimeout(120_000)
    const app = mkdtempSync(join(tmpdir(), 'tamiar-charts-'))
    installPacked(app, packages)
    const index =
      '<!doctype html><div id="root"></div><div id="chart"></div><script type="module" src="./main.tsx"></script>'
    for (const [file, code] of Object.entries({ ...files, 'index.html': index })) {
      writeFileSync(join(app, file), code)
    }
    const options = { root: app, configFile: false, logLevel: 'error', plugins } as const
    await build(options)
    const server = await preview({ ...options, preview: { port: 0 } })
    const logged: string[] = []
    page.on('console', (message) => logged.push(message.text()))
    page.on('pageerror', (error) => logged.push(error.message))
    await page.goto(server.resolvedUrls!.local[0]!)

    expect(await readTable(page, 'Monthly recurring revenue')).toEqual([
      'Jan 2026\t$31,000',
      'Feb 2026\t$32,500',
      'Mar 2026\t$34,100',
    ])
    if (name !== 'no framework') {
      const plot = page.getByRole('application', { name: 'Revenue. Line chart' })
      await plot.focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
      await page.getByRole('button', { name: 'Add March' }).click()
      const months = await readTable(page, 'Add March')
      expect(months.map((row) => row.split('\t')[1])).toEqual(['31.000', '32.500', '34.100'])
    }
    expect(logged).toEqual(name === 'no framework' ? [] : ['2026-01'])
    await server.close()
    rmSync(app, { recursive: true })
  })
}

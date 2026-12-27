import { expect, type Page, test } from '@playwright/test'
import { sidebarSlugs } from '../src/lib/sidebar'
import { docsUrl, markdownUrl } from '../src/lib/urls'

const slugs = ['', ...sidebarSlugs]

/** Errors in the console, also of the Content-Security-Policy, and uncaught ones. */
function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** Hydration that fails renders the page anew, and tells nobody. */
const countReplacedPages = (page: Page) =>
  page.addInitScript(() => {
    const pages = new Set<Element>()
    const watch = () => {
      for (const node of document.querySelectorAll('main')) pages.add(node)
      document.documentElement.dataset.replaced = String(
        [...pages].filter((node) => !node.isConnected).length,
      )
    }
    new MutationObserver(watch).observe(document, { childList: true, subtree: true })
  })

/** A page takes no clicks before it is hydrated, and its charts are drawn only after that. */
const waitUntilHydrated = (page: Page) => expect(page.locator('.tc canvas').first()).toBeVisible()

test('every page and its charts render without errors, and hydration keeps them', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const errors = collectErrors(page)
  await countReplacedPages(page)
  for (const path of ['/', ...slugs.map(docsUrl)]) {
    await test.step(path, async () => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page.locator('h1')).toHaveCount(1)
      for (const example of await page.locator('[data-slot="example"]').all()) {
        await example.scrollIntoViewIfNeeded()
        await expect(example.locator('.tc')).toBeVisible()
        await expect(example.locator('.tc canvas, .tc-number, .tc-table').first()).toBeVisible()
      }
      await expect(page.locator('html')).toHaveAttribute('data-replaced', '0')
      expect(errors, path).toEqual([])
    })
  }
})

test('the home page writes a chart in OpenUI Lang and as JSON', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  const text = page.getByRole('tabpanel')
  const canvas = page.locator('main section').first().locator('.tc canvas')
  await expect(text).toHaveText(/^root = Stack\(\[chart\]\)\s+chart = LineChart\(.+\]\}$/s)
  await expect(canvas).toBeVisible()

  await page.getByRole('tab', { name: 'JSON' }).click()
  await expect(text).toHaveText(/^\{\s+"type": "line",.+\]\s+\}$/s, { timeout: 20_000 })
  await expect(canvas).toBeVisible()
  // It follows the text a moment later.
  const hidden = () =>
    text.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight)
  await expect.poll(hidden).toBeLessThan(5)
  expect(errors).toEqual([])
})

test('every page of the docs is Markdown too', async ({ request }) => {
  const index = await (await request.get('/llms.txt')).text()
  for (const slug of slugs) {
    const markdown = await request.get(markdownUrl(slug))
    expect(markdown.headers()['content-type']).toBe('text/markdown; charset=utf-8')
    const text = await markdown.text()
    expect(text, slug).toMatch(/^# .+\n/)
    expect(text, slug).not.toMatch(/<(include|Props|Example)|json chart/)
    if (slug) expect(index).toContain(markdownUrl(slug))

    const negotiated = await request.get(docsUrl(slug), { headers: { Accept: 'text/markdown' } })
    expect(await negotiated.text(), slug).toBe(text)
  }
})

test('unknown pages are 404', async ({ request }) => {
  for (const path of ['/nope', '/docs/nope', '/docs/nope.md']) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
})

test('client navigation shows another chart', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/docs/charts/line')
  await waitUntilHydrated(page)
  await page
    .getByRole('navigation', { name: 'Docs' })
    .getByRole('link', { name: 'Funnel', exact: true })
    .click()
  await expect(page.locator('h1')).toHaveText('Funnel')
  await expect(page.locator('.tc-title')).toHaveText('Checkout in the last 30 days')
  await expect(page.locator('.tc canvas')).toBeVisible()
  expect(errors).toEqual([])
})

test('the choice of code is kept for all examples, on other pages and after a reload', async ({
  page,
}) => {
  const errors = collectErrors(page)
  const chosen = page.locator('[data-slot="example"] [role=tab][aria-selected=true]')
  const code = page.locator('[data-slot="example"] pre:visible').first()
  await page.goto('/docs/charts/line')
  await waitUntilHydrated(page)
  await expect(chosen).toHaveText(['React', 'React', 'React'])
  await expect(code).toContainText("from '@tamiar/charts/react'")
  await page.getByRole('tab', { name: 'Vue' }).last().click()
  await expect(chosen).toHaveText(['Vue', 'Vue', 'Vue'])
  await page.getByRole('navigation', { name: 'Docs' }).getByRole('link', { name: 'Pie' }).click()
  await expect(page.locator('h1')).toHaveText('Pie')
  await expect(code).toContainText("import { PieChart } from '@tamiar/charts/vue'")
  await page.reload()
  await waitUntilHydrated(page)
  await expect(chosen.first()).toHaveText('Vue')
  await expect(code).toContainText('</template>')
  await page.getByRole('tab', { name: 'Solid' }).click()
  await page.reload()
  await waitUntilHydrated(page)
  await expect(chosen.first()).toHaveText('Solid')
  await expect(code).toContainText("import { PieChart } from '@tamiar/charts/solid'")
  expect(errors).toEqual([])
})

test('every code can be chosen on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/docs/charts/pie')
  await waitUntilHydrated(page)
  const example = page.locator('[data-slot="example"]')
  const languages = {
    React: "'@tamiar/charts/react'",
    Vue: "'@tamiar/charts/vue'",
    Svelte: "'@tamiar/charts/svelte'",
    Solid: "'@tamiar/charts/solid'",
    JSON: '"type": "pie"',
  }
  await expect(example.getByRole('tab')).toHaveText(Object.keys(languages))
  const [column, tabs] = await Promise.all(
    [example, example.getByRole('tablist')].map(async (part) => (await part.boundingBox())!),
  )
  expect([tabs!.x, tabs!.width]).toEqual([column!.x, column!.width])
  for (const [label, text] of Object.entries(languages)) {
    const tab = example.getByRole('tab', { name: label })
    await tab.click()
    await expect(example.getByRole('tabpanel', { name: label })).toContainText(text)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('Markdown has the code for React and Vue once per page', async ({ request }) => {
  const markdown = await (await request.get(markdownUrl('charts/line'))).text()
  const languages = [...markdown.matchAll(/^```(\w+)$/gm)].map(([, language]) => language)
  expect(languages).toEqual(['json', 'tsx', 'vue', 'json', 'json'])
  expect(await (await request.get('/llms.txt')).text()).toMatch(
    /`@tamiar\/charts\/vue`.*`@tamiar\/charts\/svelte`.*`@tamiar\/charts\/solid`/,
  )
})

test('search finds a page', async ({ page }) => {
  await page.goto('/docs')
  await page.getByRole('button', { name: /Search the docs/ }).click()
  await page.getByRole('combobox', { name: 'Search the docs' }).fill('retention curve')
  await page.getByRole('option', { name: 'Retention curve' }).first().click()
  await expect(page.locator('h1')).toHaveText('Retention curve')
})

test('the theme changes the charts', async ({ page, colorScheme }) => {
  await page.goto('/docs/charts/pie')
  await waitUntilHydrated(page)
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'))
  expect(await isDark()).toBe(colorScheme === 'dark')
  const chart = page.locator('.tc')
  const before = await chart.evaluate((node) => getComputedStyle(node).color)
  // From system to light, then to dark.
  const toggle = page.getByRole('button', { name: /^Theme/ })
  await toggle.click()
  if (colorScheme === 'light') await toggle.click()
  expect(await isDark()).toBe(colorScheme !== 'dark')
  expect(await chart.evaluate((node) => getComputedStyle(node).color)).not.toBe(before)
})

test('a page can be used before the code of its charts is there', async ({ page }) => {
  const errors = collectErrors(page)
  await countReplacedPages(page)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/react-*.js', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/docs/charts/pie')
  const vue = page.getByRole('tab', { name: 'Vue' })
  await expect(async () => {
    await vue.click()
    await expect(vue).toHaveAttribute('aria-selected', 'true', { timeout: 100 })
  }).toPass()
  await expect(page.locator('.tc-title')).toBeVisible()
  await expect(page.locator('.tc canvas')).toHaveCount(0)
  release()
  await expect(page.locator('.tc canvas')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-replaced', '0')
  await expect(vue).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('the charts have the stored theme from the first frame on', async ({ page, colorScheme }) => {
  const stored = colorScheme === 'dark' ? 'light' : 'dark'
  await page.addInitScript((theme) => {
    localStorage.setItem('theme', theme)
    const seen = new Set<string>()
    Object.assign(window, { seen })
    const watch = () => {
      const key = document.querySelector('.tc-key path')
      if (key && document.styleSheets.length > 0) seen.add(getComputedStyle(key).stroke)
      requestAnimationFrame(watch)
    }
    watch()
  }, stored)
  const errors = collectErrors(page)
  await page.goto('/docs/charts/line')
  await expect(page.locator('.tc canvas').first()).toBeVisible()
  const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])
  // The first color of the preset classic.
  expect(seen).toEqual([stored === 'dark' ? 'rgb(106, 187, 255)' : 'rgb(25, 113, 173)'])
  expect(errors).toEqual([])
})

test('a preset changes the charts in place, and a mode keeps them from the theme', async ({
  page,
}) => {
  await page.goto('/docs/theming')
  const presets = page.locator('[data-slot="presets"]')
  const canvas = presets.locator('canvas').first()
  await canvas.scrollIntoViewIfNeeded()
  await expect(canvas).toBeVisible()
  const node = await canvas.elementHandle()
  const picture = () => node!.evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  const pictures = [await picture()]
  for (const name of ['vivid', 'earth', 'classic']) {
    await presets.getByRole('button', { name }).click()
    await expect(presets.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => pictures.includes(await picture())).toBe(false)
    pictures.push(await picture())
  }
  const keys = page.locator('[data-slot="modes"] .tc-legend li:first-child path:first-child')
  const colors = () => keys.evaluateAll((all) => all.map((key) => getComputedStyle(key).stroke))
  const before = await colors()
  expect(before).toEqual(['rgb(25, 113, 173)', 'rgb(106, 187, 255)'])
  const toggle = page.getByRole('button', { name: /^Theme/ })
  for (let times = 0; times < 2; times++) await toggle.click()
  expect(await colors()).toEqual(before)
})

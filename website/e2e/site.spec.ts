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

test('every page and its charts render without errors', async ({ page }) => {
  test.setTimeout(120_000)
  const errors = collectErrors(page)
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
      expect(errors, path).toEqual([])
    })
  }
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
  await page.getByRole('navigation', { name: 'Docs' }).getByRole('link', { name: 'Funnel' }).click()
  await expect(page.locator('h1')).toHaveText('Funnel')
  await expect(page.locator('.tc-title')).toHaveText('Checkout in the last 30 days')
  await expect(page.locator('.tc canvas')).toBeVisible()
  expect(errors).toEqual([])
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

import { writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { stories } from '../demo/stories.ts'
import { formats } from '../demo/streamed-card.tsx'
import { waitUntilPainted } from './pixels.ts'

const types = Object.keys(stories)

/** Overlapping or clipped texts, per story. */
const findLayoutProblems = (page: Page) =>
  page.evaluate(() => {
    const problems: string[] = []
    /** Without the outline and the space around letters, which only Firefox has in its boxes. */
    const boxOf = (node: SVGTextElement) => {
      const { left, right } = node.getBoundingClientRect()
      const { y, height } = node.getBBox()
      const top = node.ownerSVGElement!.getBoundingClientRect().top + y
      const middle = (left + right) / 2
      const half = node.getComputedTextLength() / 2
      return { left: middle - half, right: middle + half, top, bottom: top + height }
    }
    for (const section of document.querySelectorAll('section')) {
      const story = section.dataset.story
      const card = section.querySelector('.card')!
      const bounds = card.getBoundingClientRect()
      if (card.scrollWidth > card.clientWidth) problems.push(`${story}: wider than its card`)
      for (const metric of section.querySelectorAll('.tc-metric')) {
        const { left, right } = metric.getBoundingClientRect()
        for (const node of metric.querySelectorAll('strong, .tc-delta')) {
          const box = node.getBoundingClientRect()
          if (box.left < left + 8 || box.right > right - 8 || node.scrollWidth > box.width + 1) {
            problems.push(`${story}: "${node.textContent}" does not fit into its card`)
          }
        }
      }
      const labels = section.querySelectorAll<SVGTextElement>('.tc-surface text')
      const texts = [...labels].map((node) => ({
        name: node.textContent,
        box: boxOf(node),
        scrolls: node.closest('.tc-scroll') !== null,
      }))
      texts.forEach(({ name, box, scrolls }, index) => {
        if (!scrolls && (box.left < bounds.left + 4 || box.right > bounds.right - 4)) {
          problems.push(`${story}: "${name}" leaves the card`)
        }
        for (const other of texts.slice(index + 1)) {
          const across = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left)
          const down = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top)
          // Line boxes are taller than the letters in them.
          if (across > 0 && down > 4) problems.push(`${story}: "${name}" on "${other.name}"`)
        }
      })
    }
    return problems
  })

/** The charts are drawn again when it is done. */
async function widen(page: Page) {
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.waitForFunction(() => innerWidth === 1200)
  await page.evaluate(async () => {
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
  })
}

for (const type of types) {
  for (const locale of ['en-US', 'zh-TW', 'de-DE']) {
    test(`${type} in ${locale}: no text overlaps or leaves its card`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
      page.on('pageerror', (error) => errors.push(error.message))
      await page.setViewportSize({ width: 320, height: 900 })
      await page.goto(`?type=${type}&locale=${locale}`)
      const content = type === 'table' ? '.tc-table' : '.tc-surface'
      await expect(page.locator(content).first()).toBeVisible()
      expect(await findLayoutProblems(page)).toEqual([])
      await widen(page)
      expect(await findLayoutProblems(page)).toEqual([])
      expect(errors).toEqual([])
    })
  }
}

const story = (page: Page, name: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })

test('the tooltip stays inside a narrow window and leaves with the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('?type=line')
  const plot = story(page, 'eight series').locator('.tc-surface')
  await plot.scrollIntoViewIfNeeded()
  const box = (await plot.boundingBox())!
  for (const share of [0.02, 0.5, 0.98]) {
    await page.mouse.move(box.x + box.width * share, box.y + box.height / 2)
    const tooltip = (await page.locator('.tc-tooltip').boundingBox())!
    expect(tooltip.x).toBeGreaterThanOrEqual(0)
    expect(tooltip.x + tooltip.width).toBeLessThanOrEqual(320)
    expect(tooltip.y).toBeGreaterThanOrEqual(0)
    expect(tooltip.y + tooltip.height).toBeLessThanOrEqual(700)
  }
  await page.mouse.move(0, 0)
  await expect(page.locator('.tc-tooltip')).toHaveCount(0)
})

test('bars are found under the pointer', async ({ page }) => {
  await page.goto('?type=bar')
  const card = story(page, 'stacked')
  await card.scrollIntoViewIfNeeded()
  const [april, tick] = await Promise.all(
    ['Apr', '150'].map((label) => card.locator('.tc-axis text', { hasText: label }).boundingBox()),
  )
  await page.mouse.move(april!.x + april!.width / 2, tick!.y + tick!.height / 2)
  const tooltip = page.locator('.tc-tooltip')
  await expect(tooltip).toContainText('Apr 2025')
  await expect(tooltip.locator('[data-active]')).toContainText('Team')
  await expect(tooltip).toContainText('Total')
})

test('one tab stop per plot, arrow keys read it', async ({ page }) => {
  await page.goto('?type=line')
  const card = story(page, 'two series')
  await card.locator('.tc-surface').focus()
  await page.keyboard.press('ArrowRight')
  await expect(card.getByRole('status')).toHaveText(/Jan 1, 2026\. Web 5,\d+\. Mobile/)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('End')
  await expect(card.getByRole('status')).toHaveText(/Mar 31, 2026\. Mobile .* Web/)
  await page.keyboard.press('Escape')
  await expect(page.locator('.tc-tooltip')).toHaveCount(0)
})

test('the table shows the same data', async ({ page }) => {
  await page.goto('?type=bar')
  const card = story(page, 'grouped')
  await card.getByRole('button', { name: 'Show as table' }).click()
  await expect(card.getByRole('row', { name: 'Mobile 2.1% 2.9%' })).toBeVisible()
  await card.getByRole('button', { name: 'Show as chart' }).click()
  await expect(card.locator('canvas')).toBeVisible()
})

for (const [format, { write }] of Object.entries(formats)) {
  test(`a chart streamed as ${format} stands next to its text`, async ({ page }, { project }) => {
    test.skip(format !== 'JSON' && !project.name.startsWith('react'), 'OpenUI is only for React')
    await page.setViewportSize({ width: 1200, height: 900 })
    await page.goto('?type=line')
    const { chart, streamed } = stories.line.find(({ name }) => name === 'streaming, late')!
    const text = write(chart)
    const card = story(page, `streaming, late (${format})`)
    expect(await card.locator('pre').textContent()).toBe(text)
    expect(await card.locator('mark').textContent()).toBe(text.slice(0, text.length * streamed!))
    await expect(card.locator('canvas')).toBeVisible()
    const [plot, source] = await Promise.all(
      ['.card', 'pre'].map((part) => card.locator(part).boundingBox()),
    )
    expect(source!.x).toBeGreaterThan(plot!.x + plot!.width)
    expect(source!.y).toBe(plot!.y)

    await page.goto('?type=line&play=1')
    const written = async () => (await card.locator('mark').textContent())!.length
    const before = await written()
    await expect.poll(written).not.toBe(before)
  })
}

test('settings change the charts in place, and another type starts at the top', async ({
  page,
}) => {
  await page.goto('?type=line')
  const chart = await page.locator('main .tc').first().elementHandle()
  const settings = page.getByRole('group', { name: 'Page' })
  await page.evaluate(() => scrollTo(0, 500))
  await settings.getByRole('link', { name: 'Dark' }).click()
  await expect(settings.getByRole('link', { name: 'Dark' })).toHaveAttribute('aria-current', 'true')
  await expect(page).toHaveURL(/scheme=dark/)
  expect(await chart!.evaluate((node) => node.isConnected)).toBe(true)
  expect(await page.evaluate(() => scrollY)).toBe(500)

  await page.getByRole('link', { name: 'Donut' }).click()
  await expect(page.getByRole('heading', { name: 'Donut' })).toBeVisible()
  await expect(story(page, 'parts').locator('canvas')).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.goBack()
  await expect(story(page, 'two series').locator('canvas')).toBeVisible()
})

test('the theme is chosen from a menu, by mouse or keyboard', async ({ page }) => {
  await page.goto('?type=line')
  const button = page.getByRole('button', { name: 'Theme' })
  const menu = page.getByRole('menu', { name: 'Theme' })
  const item = (name: string) => menu.getByRole('menuitemradio', { name, exact: true })
  await expect(button).toHaveText('Theme: Primer')

  await button.click()
  await expect(item('Primer')).toBeFocused()
  await item('Lancet').click()
  await expect(menu).toBeHidden()
  await expect(button).toHaveText('Theme: Lancet')
  await expect(page).toHaveURL(/theme=lancet/)

  await button.press('Enter')
  await expect(item('Lancet')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(item('Primer')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/theme=primer/)
  await expect(button).toBeFocused()

  await button.press('Enter')
  await expect(item('Primer')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
})

test.describe('touch', () => {
  test.use({ hasTouch: true })

  test('a tap opens the tooltip and a tap elsewhere closes it', async ({ page }) => {
    await page.goto('?type=line')
    await story(page, 'two series').locator('.tc-surface').tap()
    await expect(page.locator('.tc-tooltip')).toBeVisible()
    await page.locator('h2').first().tap()
    await expect(page.locator('.tc-tooltip')).toHaveCount(0)
  })
})

test('charts have the same pixels as those of React, in every type', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('react'), 'It is the one the others are compared with')
  test.setTimeout(180_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // As high as the longest page, because charts far off the screen are not painted.
  await page.setViewportSize({ width: 1200, height: 8600 })
  const shoot = async (address: string) => {
    await page.goto(address)
    await page.addStyleTag({
      content: '[data-story$="(OpenUI Lang)"] { display: none !important }',
    })
    await expect(page.locator('.tc-surface, .tc-table').first()).toBeVisible()
    await waitUntilPainted(page)
    return page.locator('main').screenshot()
  }
  for (const type of types) {
    for (const scheme of ['light', 'dark']) {
      const query = `?type=${type}&scheme=${scheme}`
      // A page can be taken too early on a busy machine, but not twice.
      let isSame = false
      for (let attempt = 1; attempt <= 2 && !isSame; attempt++) {
        const [own, expected] = [await shoot(query), await shoot(`/${query}`)]
        isSame = own.equals(expected)
        if (isSame) continue
        for (const [name, image] of Object.entries({ own, expected })) {
          const path = info.outputPath(`${type}-${scheme}-${attempt}-${name}.png`)
          writeFileSync(path, image)
          await info.attach(`${query}, attempt ${attempt}, ${name}`, { path })
        }
      }
      expect.soft(isSame, query).toBe(true)
    }
  }
})

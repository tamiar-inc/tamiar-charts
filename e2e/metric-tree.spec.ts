import { expect, type Page, test } from '@playwright/test'

const story = (page: Page, name: string) => page.locator(`section[data-story="${name}"]`)

/** Where the texts of a metric are. */
const placeOf = (page: Page, name: string, label: string) =>
  story(page, name)
    .locator('.tc-metric', { has: page.getByText(label, { exact: true }) })
    .evaluate((card) => {
      const [own, text, plot] = [
        card,
        card.firstElementChild!,
        card.closest('.tc-scroll, .tc')!,
      ].map((node) => node.getBoundingClientRect())
      return {
        isSeen: text!.left >= plot!.left - 1 && text!.right <= plot!.right + 1,
        fromMiddle: Math.max(
          Math.abs(text!.x + text!.width / 2 - own!.x - own!.width / 2),
          Math.abs(text!.y + text!.height / 2 - own!.y - own!.height / 2),
        ),
      }
    })

test('texts are in the middle of their cards, also below the end of the window', async ({
  page,
}) => {
  await page.goto('?type=metric-tree')
  await expect(page.locator('.tc-metric').first()).toBeVisible()
  for (const [name, label] of [
    ['subscription app', 'Recurring revenue'],
    ['deep', 'Impressions'],
  ] as const) {
    expect((await placeOf(page, name, label)).fromMiddle).toBeLessThan(1.5)
  }
})

test('the texts of a wide card stay in view while the chart scrolls', async ({ page }) => {
  await page.goto('?type=metric-tree')
  const scroller = story(page, 'lower than it needs').locator('.tc-scroll')
  for (const left of [0, 10_000]) {
    await scroller.evaluate((node, left) => node.scrollTo({ left }), left)
    expect(await placeOf(page, 'lower than it needs', '季營收')).toMatchObject({ isSeen: true })
  }
})

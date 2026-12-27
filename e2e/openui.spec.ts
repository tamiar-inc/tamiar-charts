import { expect, test } from '@playwright/test'
import { questions } from '../demo/openui/questions.ts'
import { stories } from '../demo/stories.ts'

const programs = [...questions.map((_, index) => `question ${index + 1}`), ...Object.keys(stories)]

test('programs in OpenUI Lang are drawn while they arrive', async ({ page }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', (error) => errors.push(error.message))
  for (const program of programs) {
    for (const share of [0.2, 0.5, 0.8, 1]) {
      await page.goto(`/openui/?program=${program}&share=${share}`)
      await expect(page.locator('pre')).not.toBeEmpty()
      if (share === 1) await expect(page.locator('.tc-surface, .tc-table').first()).toBeVisible()
      expect(await page.locator('[role=alert]').allTextContents(), `${program} ${share}`).toEqual(
        [],
      )
    }
  }
  expect(errors).toEqual([])
})

test('a chart keeps its height while its text arrives', async ({ page }) => {
  await page.goto('/openui/?program=line&share=0.3')
  const chart = page.locator('figure')
  const height = (await chart.boundingBox())!.height
  const slider = page.getByRole('slider')
  const length = Number(await slider.getAttribute('max'))
  for (const share of [0.5, 0.7, 0.9, 1]) {
    await slider.fill(String(Math.round(length * share)))
    expect((await chart.boundingBox())!.height).toBe(height)
  }
  await expect(page.locator('canvas')).toBeVisible()
})

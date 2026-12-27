/** Saves the gallery to screenshots/, one image per type and theme; run `bun run dev` first. */
import { chromium } from '@playwright/test'
import { stories } from '../demo/stories.ts'

const browser = await chromium.launch()
// As high as the longest page, because charts far off the screen are not painted.
const page = await browser.newPage({ viewport: { width: 1200, height: 7000 } })
for (const type of Object.keys(stories)) {
  for (const theme of ['light', 'dark']) {
    await page.goto(`http://localhost:5199/?type=${type}&theme=${theme}`)
    await page.locator('.tc-surface, .tc-table').first().waitFor()
    await page.locator('#root').screenshot({ path: `screenshots/${type}-${theme}.png` })
  }
}
await browser.close()

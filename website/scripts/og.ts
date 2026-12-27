/** Writes public/og.png, the start of the home page, from `bun run dev` or `bun run preview`. */
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://localhost:3000'
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  reducedMotion: 'reduce',
})
await page.goto(url, { waitUntil: 'networkidle' })
await page.screenshot({ path: 'public/og.png' })
await browser.close()

import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1300, height: 1500 } })
page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)))
page.on('pageerror', (e) => console.log('PAGE', e.message))
for (const arg of process.argv.slice(2)) {
  const [program, share = '1', theme = 'light', width = '1300'] = arg.split('@')
  await page.setViewportSize({ width: Number(width), height: 1500 })
  await page.goto(`http://localhost:5199/openui/?program=${program}&share=${share}&theme=${theme}`)
  await page
    .locator('figure')
    .first()
    .waitFor({ timeout: 5000 })
    .catch(() => console.log('no figure', arg))
  await page.waitForTimeout(300)
  await page
    .locator('.columns')
    .screenshot({ path: `/tmp/shot-${arg.replaceAll(/[ @]/g, '_')}.png` })
}
await browser.close()

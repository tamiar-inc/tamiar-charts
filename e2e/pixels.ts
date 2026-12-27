import type { Page } from '@playwright/test'

export const BLUE = [25, 113, 173]
export const DARK_BLUE = [106, 187, 255]

/** Red, green, blue and opacity of the canvas at a place in pixels of the page. */
export const pixel = (page: Page, x: number, y: number) =>
  page
    .locator('canvas')
    .first()
    .evaluate(
      (canvas: HTMLCanvasElement, [x, y]) => {
        const box = canvas.getBoundingClientRect()
        const ratio = canvas.width / box.width
        const at = [(x! - box.x) * ratio, (y! - box.y) * ratio].map(Math.floor)
        return [...canvas.getContext('2d')!.getImageData(at[0]!, at[1]!, 1, 1).data]
      },
      [x, y],
    )

/** The middle of an axis label, which is where its tick is. */
export const middle = async (page: Page, label: string) => {
  const box = (await page.locator('.tc-axis text', { hasText: label }).first().boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Of the bar over `up`, just above zero. */
export const barColor = async (page: Page) => {
  const [bar, zero] = [await middle(page, 'up'), await middle(page, '0')]
  return (await pixel(page, bar.x, zero.y - 8)).slice(0, 3)
}

import { expect, type Page } from '@playwright/test'

/** A page, or the part of it with one chart. */
type Place = Pick<Page, 'locator'>

/** The first color of the default. */
export const BLUE = [0, 110, 219]

/** A first color that differs by mode, which that of the default does not. */
export const tones = { color1: { light: '#1971ad', dark: '#6abbff' } } as const
export const LIGHT_TONE = [25, 113, 173]
export const DARK_TONE = [106, 187, 255]

/** Red, green, blue and opacity of the canvas at a place in pixels of the page. */
export const pixel = (place: Place, x: number, y: number) =>
  place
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
export const middle = async (place: Place, label: string) => {
  const box = (await place.locator('.tc-axis text', { hasText: label }).first().boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Of the bar over `up`, just above zero. */
export const barColor = async (place: Place) => {
  const [bar, zero] = [await middle(place, 'up'), await middle(place, '0')]
  return (await pixel(place, bar.x, zero.y - 8)).slice(0, 3)
}

/** Until the borders of the maps are there, and charts near the screen are painted, some frames later. */
export async function waitUntilPainted(page: Page) {
  await expect(page.locator('.tc-surface text', { hasText: 'Loading' })).toHaveCount(0)
  await page.evaluate(async () => {
    for (let frame = 0; frame < 10; frame++) await new Promise(requestAnimationFrame)
  })
}

import { realpathSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { stories } from '../demo/stories.ts'
import type { ChartHost, ChartProps } from '../src/index.ts'
import { barColor, DARK_TONE, LIGHT_TONE, middle, pixel, tones } from './pixels.ts'

type Look = Pick<ChartHost, 'theme' | 'mode'>
type Counts = { paints: number; measures: number }
type Shown = Counts & { update: (props: ChartProps, look: Look) => void }

const bars: ChartProps = {
  type: 'bar',
  x: ['up', 'down'],
  series: [{ name: 's', values: [5, -5] }],
}

const pages = {
  light: 'color-scheme: light; background: #fff; color: #18181b',
  dark: 'color-scheme: dark; background: #18181b; color: #fafafa',
}

const withTones = ({ theme, mode }: Look): Look => ({ theme: { ...tones, ...theme }, mode })

/** One chart alone on a page of its own style, without a framework. */
async function show(page: Page, props: ChartProps, look: Look = {}, style = pages.light) {
  await page.goto('/?type=table')
  await expect(page.locator('.tc').first()).toBeVisible()
  await page.evaluate(
    async ([path, props, look, style]) => {
      const { Chart, createChart } = (await import(path)) as typeof import('../src/index.ts')
      document.body.style.cssText = style
      const place = document.createElement('div')
      place.style.width = '500px'
      document.body.replaceChildren(place)
      const chart = createChart(Chart, props, look)
      const shown: Shown = { paints: 0, measures: 0, update: chart.update }
      Object.assign(window, { shown })
      const { getContext } = HTMLCanvasElement.prototype
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        ...args: [string]
      ) {
        if (this.isConnected) shown.paints++
        return getContext.apply(this, args)
      } as typeof getContext
      const { measureText } = CanvasRenderingContext2D.prototype
      CanvasRenderingContext2D.prototype.measureText = function (text) {
        shown.measures++
        return measureText.call(this, text)
      }
      chart.mount(place)
    },
    [`/@fs${realpathSync('src/index.ts')}`, props, withTones(look), style] as const,
  )
}

const update = (page: Page, props: ChartProps, look: Look) =>
  page.evaluate(
    ([props, look]) => (window as unknown as { shown: Shown }).shown.update(props, look),
    [props, withTones(look)] as const,
  )

const counts = (page: Page) =>
  page.evaluate((): Counts => {
    const { paints, measures } = (window as unknown as { shown: Shown }).shown
    return { paints, measures }
  })

const setStyle = (page: Page, name: string, value: string) =>
  page.evaluate(([name, value]) => document.body.style.setProperty(name, value), [
    name,
    value,
  ] as const)

const colorOf = (page: Page, selector: string, property = 'color') =>
  page
    .locator(selector)
    .first()
    .evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property)

/** Of the zero line between the bars, as red, green, blue and opacity. */
async function axisColor(page: Page) {
  const [up, down, zero] = await Promise.all(['up', 'down', '0'].map((name) => middle(page, name)))
  const x = (up!.x + down!.x) / 2
  const rows = await Promise.all([-1, 0, 1].map((row) => pixel(page, x, zero!.y + row)))
  return rows.find((color) => color[3]! > 50)
}

test.describe('the canvas follows', () => {
  const changes: Record<string, (page: Page) => Promise<unknown>> = {
    'the color scheme of the page': (page) => setStyle(page, 'color-scheme', 'dark'),
    'a class with a color scheme': (page) =>
      page.evaluate(() => {
        document.body.style.colorScheme = ''
        const style = document.createElement('style')
        style.textContent = '.dark { color-scheme: dark }'
        document.head.append(style)
        document.body.classList.add('dark')
      }),
    'the color scheme of the system': async (page) => {
      await setStyle(page, 'color-scheme', 'light dark')
      await page.emulateMedia({ colorScheme: 'dark' })
    },
    'a theme switch that turns transitions off': (page) =>
      page.evaluate(() => {
        const style = document.createElement('style')
        style.textContent = '*,*::before,*::after{transition:none!important}'
        document.head.append(style)
        document.body.style.colorScheme = 'dark'
        getComputedStyle(document.body)
        setTimeout(() => style.remove(), 1)
      }),
    'the mode': (page) => update(page, bars, { mode: 'dark' }),
    'the mode of the system': async (page) => {
      await update(page, bars, { mode: 'system' })
      await page.emulateMedia({ colorScheme: 'dark' })
    },
    'the theme': (page) => update(page, bars, { theme: { color1: '#6abbff' } }),
  }
  for (const [name, change] of Object.entries(changes)) {
    test(name, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
      await show(page, bars)
      expect(await barColor(page)).toEqual(LIGHT_TONE)
      await change(page)
      await expect.poll(() => barColor(page)).toEqual(DARK_TONE)
    })
  }

  test('the color scheme of the page while the chart is hidden', async ({ page }) => {
    await show(page, bars)
    await setStyle(page, 'display', 'none')
    await setStyle(page, 'color-scheme', 'dark')
    // Its size does not change, and nothing else tells either.
    await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => setTimeout(next))))
    await setStyle(page, 'display', '')
    await expect.poll(() => barColor(page)).toEqual(DARK_TONE)
  })

  for (const transition of ['none', 'color 0.2s']) {
    test(`the text color of the page, with transition ${transition}`, async ({ page }) => {
      await show(page, bars)
      await setStyle(page, 'transition', transition)
      const [red] = (await axisColor(page))!
      expect(red).toBeLessThan(40)
      await setStyle(page, 'color', 'rgb(255, 0, 0)')
      await expect.poll(async () => (await axisColor(page))!.slice(0, 3)).toEqual([255, 0, 0])
      // 45% of it.
      expect((await axisColor(page))![3]).toBeCloseTo(0.45 * 255, -1)
    })
  }
})

// WebKit has none, and Firefox takes the light ones then.
const onlyChromium = { tag: '@chromium' }

test(
  'the colors the reader forces win over a theme, but not over the palette',
  onlyChromium,
  async ({ page }) => {
    const theme = { foreground: '#ff0000', border: '#ff0000', surface: '#ff0000' } as const
    await show(page, bars, { theme })
    expect((await axisColor(page))!.slice(0, 3)).toEqual([255, 0, 0])
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
    // The page is light, but the forced background is not.
    await expect.poll(() => barColor(page)).toEqual(DARK_TONE)
    const [red, green, blue] = (await axisColor(page))!
    expect(green).toBe(red)
    expect(blue).toBe(red)
    await page.locator('.tc-surface').focus()
    await page.keyboard.press('ArrowRight')
    expect(await colorOf(page, '.tc-tooltip', 'background-color')).not.toBe('rgb(255, 0, 0)')
  },
)

test('another theme or mode paints once, and keeps the drawing and what the reader did', async ({
  page,
}) => {
  const tree: ChartProps = {
    type: 'tree',
    direction: 'right',
    height: 200,
    nodes: [{ id: 'root' }, ...Array.from({ length: 12 }, (_, index) => ({ id: `part ${index}` }))],
    links: Array.from({ length: 12 }, (_, index) => ({
      source: `part ${index}`,
      target: 'root',
      kind: index % 2 ? 'driver' : 'component',
    })),
  }
  await show(page, tree)
  const scroller = page.locator('.tc-scroll')
  await page.locator('.tc-surface').focus()
  await page.keyboard.press('End')
  await expect(page.locator('.tc-tooltip')).toBeVisible()
  const state = async () => [
    await scroller.evaluate((node) => node.scrollTop),
    await page.locator('.tc-tooltip').innerText(),
    await page.evaluate(() => document.activeElement!.className),
  ]
  const before = [await state(), await counts(page)] as const
  expect(before[0][0]).toBeGreaterThan(0)
  const looks: Look[] = [
    { theme: { foreground: '#ff0000', color1: '#00ff00' } },
    { theme: { foreground: '#ff0000', color1: '#00ff00' }, mode: 'dark' },
    { theme: { foreground: { light: '#111111', dark: '#eeeeee' } }, mode: 'dark' },
  ]
  for (const look of looks) await update(page, tree, look)
  // Each changes some of the colors. No more comes later.
  await page.waitForTimeout(100)
  expect(await state()).toEqual(before[0])
  expect(await counts(page)).toEqual({ ...before[1], paints: before[1].paints + looks.length })

  await page.getByRole('button', { name: 'Show as table' }).click()
  await update(page, tree, { mode: 'light' })
  await expect(page.locator('.tc-table')).toBeVisible()
})

test('a light chart in a dark page, and the other way round', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  for (const [mode, other] of [
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const) {
    await show(page, bars, { mode }, pages[other])
    expect(await barColor(page)).toEqual(mode === 'dark' ? DARK_TONE : LIGHT_TONE)
    // The text is still that of the page.
    expect(await colorOf(page, '.tc')).toBe(await colorOf(page, 'body'))
    await page.locator('.tc-surface').focus()
    await page.keyboard.press('ArrowRight')
    // Both of the mode, so that it can be read.
    const isDark = (color: string) => Number(/\d+/.exec(color)![0]) < 128
    expect(isDark(await colorOf(page, '.tc-tooltip', 'background-color'))).toBe(mode === 'dark')
    expect(isDark(await colorOf(page, '.tc-tooltip'))).toBe(mode === 'light')
  }
})

test('the page shows through hollow points, gaps and the chart itself', async ({ page }) => {
  const ground = 'color-scheme: light; color: #000; background: rgb(255, 200, 100)'
  /** Red, green and blue of the screen, which has more than the canvas. */
  const seen = async (x: number, y: number) => {
    const source = (await page.screenshot()).toString('base64')
    return page.evaluate(
      async ([source, x, y]) => {
        const image = new Image()
        image.src = `data:image/png;base64,${source}`
        await image.decode()
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')!
        context.drawImage(image, -Math.floor(Number(x)), -Math.floor(Number(y)))
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      },
      [source, x, y] as const,
    )
  }
  const line: ChartProps = {
    type: 'line',
    x: ['a', 'b', 'c'],
    incomplete: 1,
    series: [{ name: 's', values: [4, 4, 4] }],
    references: [{ label: 'none', value: 0 }],
  }
  await show(page, line, {}, ground)
  const [{ x }, { y }] = [await middle(page, 'c'), await middle(page, '4')]
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 0])
  expect(await seen(x, y)).toEqual([255, 200, 100])
  expect(await colorOf(page, '.tc', 'background-color')).toBe('rgba(0, 0, 0, 0)')

  await show(page, line, { theme: { background: '#102030', foreground: '#ffffff' } }, ground)
  expect(await seen(x, y)).toEqual([16, 32, 48])
})

test('no text is dimmed twice, in any type', async ({ page }) => {
  for (const type of Object.keys(stories)) {
    await page.goto(`/?type=${type}`)
    await expect(page.locator('.tc').first()).toBeVisible()
    if (type === 'line') await page.getByRole('button', { name: 'Show as table' }).last().click()
    const plot = page.locator('.tc-surface').first()
    if (await plot.count()) {
      await plot.focus()
      await page.keyboard.press('ArrowRight')
    }
    const opacities = await page.locator('.tc *').evaluateAll((nodes) => {
      const found = nodes.map((node) => /\/ ([\d.]+)\)/.exec(getComputedStyle(node).color)?.[1])
      return [...new Set(found)].filter((opacity) => opacity !== undefined)
    })
    // The colors for the canvas have those of lines too.
    expect(
      opacities.filter((opacity) => !['0.65', '0.45', '0.14'].includes(opacity)),
      type,
    ).toEqual([])
  }
})

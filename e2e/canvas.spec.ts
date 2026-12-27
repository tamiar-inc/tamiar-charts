import { realpathSync } from 'node:fs'
import { chromium, expect, type Locator, type Page, test } from '@playwright/test'
import { stories } from '../demo/stories.ts'
import type { ChartSpec } from '../src/schema/index.ts'
import { BLUE, barColor, DARK_BLUE, middle, pixel } from './pixels.ts'
import { readPrinted } from './printed.ts'

const open = async (page: Page, spec: ChartSpec) => {
  await page.goto(`/?spec=${encodeURIComponent(JSON.stringify(spec))}`)
  await expect(page.locator('canvas').first()).toBeAttached()
}

const bars: ChartSpec = {
  type: 'bar',
  x: ['up', 'down'],
  series: [{ name: 's', values: [5, -5] }],
}

for (const ratio of [1, 2]) {
  test.describe(`at pixel ratio ${ratio}`, () => {
    test.use({ deviceScaleFactor: ratio })

    test('a gap is empty and the points around it are drawn', async ({ page }) => {
      await open(page, {
        type: 'line',
        x: ['a', 'b', 'c', 'd', 'e'],
        series: [{ name: 's', values: [10, 10, null, 10, 10] }],
        references: [{ label: 'none', value: 0 }],
      })
      const { y } = await middle(page, '10')
      const x = await Promise.all(['a', 'b', 'c', 'd', 'e'].map((name) => middle(page, name)))
      const between = (left: number) => (x[left]!.x + x[left + 1]!.x) / 2
      const drawn = await Promise.all([0, 1, 2, 3].map((left) => pixel(page, between(left), y)))
      const isBlue = drawn.map(([r, g, b]) => String([r, g, b]) === String(BLUE))
      expect(isBlue).toEqual([true, false, false, true])
    })

    test('bars start at a zero line of one sharp pixel', async ({ page }) => {
      await open(page, bars)
      const canvas = page.locator('canvas')
      const box = (await canvas.boundingBox())!
      expect(await canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBe(box.width * ratio)
      const zero = await middle(page, '0')
      const [up, down] = [await middle(page, 'up'), await middle(page, 'down')]
      expect((await pixel(page, up.x, zero.y - 8)).slice(0, 3)).toEqual(BLUE)
      expect((await pixel(page, up.x, zero.y + 8))[3]).toBe(0)
      expect((await pixel(page, down.x, zero.y + 8)).slice(0, 3)).toEqual(BLUE)
      expect((await pixel(page, down.x, zero.y - 8))[3]).toBe(0)
      // Between the bars there is only the line.
      const opacities = await canvas.evaluate(
        (node: HTMLCanvasElement, [x, y]) => {
          const data = node.getContext('2d')!.getImageData(x!, y!, 1, 16).data
          return data.filter((_, index) => index % 4 === 3)
        },
        [((up.x + down.x) / 2 - box.x) * ratio, (zero.y - box.y) * ratio - 8].map(Math.round),
      )
      expect(Object.values(opacities).filter((opacity) => opacity > 0)).toEqual(
        Array.from({ length: ratio }, () => 255),
      )
    })
  })
}

test('is sharp again when the pixel ratio changes', async ({ page }) => {
  await open(page, bars)
  const size = () =>
    page
      .locator('canvas')
      .evaluate((node: HTMLCanvasElement) => node.width / node.getBoundingClientRect().width)
  expect(await size()).toBe(1)
  const session = await page.context().newCDPSession(page)
  const { width, height } = page.viewportSize()!
  for (const ratio of [2, 1.5, 1]) {
    await session.send('Emulation.setDeviceMetricsOverride', {
      // As with zoom, the page has another width too.
      width: Math.round(width / ratio),
      height,
      deviceScaleFactor: ratio,
      mobile: false,
    })
    await expect.poll(size).toBeCloseTo(ratio, 2)
    const bar = await middle(page, 'up')
    expect((await pixel(page, bar.x, (await middle(page, '0')).y - 8)).slice(0, 3)).toEqual(BLUE)
  }
})

test.describe('colors follow', () => {
  const changes: Record<string, (page: Page) => Promise<unknown>> = {
    'a class': (page) => page.evaluate(() => document.body.classList.add('dark')),
    'an attribute': (page) => page.evaluate(() => (document.body.dataset.theme = 'dark')),
    'the color scheme of the page': (page) =>
      page.evaluate(() => (document.body.style.colorScheme = 'dark')),
    'the color scheme of the system': (page) => page.emulateMedia({ colorScheme: 'dark' }),
    'a theme switch that turns transitions off': (page) =>
      page.evaluate(() => {
        const style = document.createElement('style')
        style.textContent = '*,*::before,*::after{transition:none!important}'
        document.head.append(style)
        document.body.classList.add('dark')
        getComputedStyle(document.body)
        setTimeout(() => style.remove(), 1)
      }),
  }
  for (const [name, change] of Object.entries(changes)) {
    test(name, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
      await open(page, bars)
      await page.addStyleTag({ content: ':root { color-scheme: light dark !important }' })
      expect(await barColor(page)).toEqual(BLUE)
      await change(page)
      await expect.poll(() => barColor(page)).toEqual(DARK_BLUE)
    })
  }

  test('while the chart is hidden', async ({ page }) => {
    await open(page, bars)
    const show = (display: string) =>
      page.locator('section').evaluate((node, value) => (node.style.display = value), display)
    await show('none')
    await page.evaluate(() => (document.body.dataset.theme = 'dark'))
    // Its size does not change, and nothing else tells either.
    await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => setTimeout(next))))
    await show('')
    await expect.poll(() => barColor(page)).toEqual(DARK_BLUE)
  })

  test('variables of the host', async ({ page }) => {
    await open(page, bars)
    await page.evaluate(() => document.body.style.setProperty('--tc-color-1', 'rgb(1 2 3)'))
    await expect.poll(() => barColor(page)).toEqual([1, 2, 3])
  })

  test('colors the reader forces, for all but the palette', async ({ page }) => {
    await open(page, { ...bars, references: [{ label: 'goal', value: 0 }] })
    const zero = await middle(page, '0')
    /** The rule across the plot at the goal. */
    const line = async () => {
      const [up, down] = [await middle(page, 'up'), await middle(page, 'down')]
      const rows = await Promise.all(
        [-1, 0, 1].map((row) => pixel(page, (up.x + down.x) / 2, zero.y + row)),
      )
      return `rgb(${rows
        .find((color) => color[3] === 255)
        ?.slice(0, 3)
        .join(', ')})`
    }
    const system = () =>
      page.evaluate(() => {
        const node = document.body.appendChild(document.createElement('i'))
        node.style.color = 'CanvasText'
        const { color } = getComputedStyle(node)
        node.remove()
        return color
      })
    expect(await line()).not.toBe(await system())
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
    await expect.poll(line).toBe(await system())
    // The page is light, but the forced background is not.
    expect(await barColor(page)).toEqual(DARK_BLUE)
  })
})

/** Counts how often each canvas is painted from now on. */
const countPaints = (page: Page) =>
  page.addInitScript(() => {
    const counts = ((window as unknown as { paints: number[] }).paints = [])
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      if (this.isConnected) counts.push(1 as never)
      return getContext.apply(this, args as never)
    } as typeof getContext
  })
const paints = (page: Page) =>
  page.evaluate(() => (window as unknown as { paints: number[] }).paints.length)

test('hover and keyboard do not paint, in any type', async ({ page }) => {
  await countPaints(page)
  for (const type of Object.keys(stories)) {
    if (type === 'table') continue
    await page.goto(`/?type=${type}`)
    const card = page.locator('section').first()
    await expect(card.locator('canvas').first()).toBeAttached()
    // The borders of the map come later.
    await page.waitForLoadState('networkidle')
    const before = await paints(page)
    expect(before, type).toBeGreaterThan(0)
    const plot = card.locator('.tc-surface')
    const box = (await plot.boundingBox())!
    for (let step = 1; step < 20; step++) {
      await page.mouse.move(box.x + (box.width * step) / 20, box.y + (box.height * step) / 20)
    }
    await plot.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.tc-tooltip'), type).toBeVisible()
    await page.keyboard.press('End')
    expect(await paints(page), type).toBe(before)
  }
})

test('a graph wider than its chart scrolls to what the keyboard is at', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/?type=tree')
  const plot = page.locator('section').first().locator('.tc-surface')
  await plot.focus()
  await page.keyboard.press('End')
  const card = page.locator('section').first().locator('.tc-card', { hasText: 'Product reviews' })
  await expect
    .poll(async () => {
      const box = (await card.boundingBox())!
      return box.x >= 0 && box.x + box.width <= 320
    })
    .toBe(true)
  await expect(page.locator('.tc-tooltip')).toContainText('Product reviews')
})

test('every country is painted at its place', async ({ page }) => {
  await open(page, {
    type: 'map',
    title: 'Signups',
    legend: false,
    parts: [
      { label: 'TW', value: 10 },
      { label: 'BR', value: 10 },
    ],
  })
  await page.waitForLoadState('networkidle')
  await page.locator('.tc-surface').focus()
  for (const name of ['Taiwan', 'Brazil']) {
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.tc-tooltip')).toContainText(name)
    const box = (await page.locator('.tc-outline').boundingBox())!
    const [red, , blue, opacity] = await pixel(page, box.x + box.width / 2, box.y + box.height / 2)
    // The strongest shade of blue; land without a value is gray.
    expect(blue! - red!, name).toBeGreaterThan(80)
    expect(opacity).toBeGreaterThan(180)
  }
})

test('a donut of nearly one part is whole, around its hole', async ({ page }) => {
  await open(page, {
    type: 'donut',
    title: 'Plans',
    parts: [
      { label: 'Free', value: 1e9 },
      { label: 'Pro', value: 1 },
    ],
  })
  await page.locator('.tc-surface').focus()
  await page.keyboard.press('ArrowRight')
  const box = (await page.locator('.tc-outline').boundingBox())!
  const at = (right: number, down: number) =>
    pixel(page, box.x + (box.width * (1 + right)) / 2, box.y + (box.height * (1 + down)) / 2)
  for (const [right, down] of [
    [0.8, 0],
    [0, 0.8],
    [-0.8, 0],
    [-0.1, -0.8],
  ] as const) {
    expect((await at(right, down)).slice(0, 3)).toEqual(BLUE)
  }
  expect((await at(0, 0))[3]).toBe(0)
})

test('pointer, touch and keyboard find the same value', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ hasTouch: true, baseURL })
  await open(page, {
    type: 'line',
    x: ['a', 'b', 'c'],
    series: [
      { name: 'low', values: [1, 2, 3] },
      { name: 'high', values: [7, 8, 9] },
    ],
  })
  const plot = page.locator('.tc-surface')
  const tooltip = page.locator('.tc-tooltip')
  const at = { x: (await middle(page, 'b')).x, y: (await middle(page, '8')).y }
  await page.mouse.move(at.x + 5, at.y + 5)
  const byPointer = await tooltip.innerHTML()
  expect(byPointer).toContain('high')
  await page.mouse.move(0, 0)
  await expect(tooltip).toHaveCount(0)
  await page.touchscreen.tap(at.x + 5, at.y + 5)
  expect(await tooltip.innerHTML()).toBe(byPointer)
  await page.touchscreen.tap(2, 2)
  await expect(tooltip).toHaveCount(0)
  await plot.focus()
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key)
  expect(await tooltip.innerHTML()).toBe(byPointer)
  await page.close()
})

const isEmpty = (canvas: Locator) =>
  canvas.evaluate((node: HTMLCanvasElement) =>
    node
      .getContext('2d')!
      .getImageData(0, 0, node.width, node.height)
      .data.every((value) => value === 0),
  )

test('a chart off the screen is painted when it comes near', async ({ page }) => {
  await page.goto('/?type=line')
  const last = page.locator('canvas').last()
  await expect(page.locator('canvas').first()).toBeAttached()
  expect(await isEmpty(page.locator('canvas').first())).toBe(false)
  expect(await isEmpty(last)).toBe(true)
  await last.scrollIntoViewIfNeeded()
  await expect.poll(() => isEmpty(last)).toBe(false)
})

test('printing paints every chart, in more detail', async ({ page }) => {
  await page.goto('/?type=line')
  const last = page.locator('canvas').last()
  await expect(page.locator('canvas').first()).toBeAttached()
  await page.evaluate(() =>
    window.addEventListener('beforeprint', () => {
      const canvas = [...document.querySelectorAll('canvas')].at(-1)!
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      document.body.dataset.printed = `${data.some((value) => value > 0)} ${canvas.width / canvas.clientWidth}`
    }),
  )
  await page.pdf()
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'true 4')
  const ratio = () => last.evaluate((node: HTMLCanvasElement) => node.width / node.clientWidth)
  await expect.poll(ratio).toBe(1)
})

test('paper has its own colors, and every mark at its label', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, {
    type: 'line',
    x: [0, 10],
    series: [{ name: 's', values: [0, 8] }],
    references: [{ label: 'Goal', value: 6 }],
  })
  await page.addStyleTag({ content: ':root { color-scheme: light dark !important }' })
  const surface = (await page.locator('.tc-surface').boundingBox())!
  const { boxes, texts } = readPrinted(await page.pdf({ printBackground: true, width: '1300px' }))
  const lines = (color: string) =>
    boxes.filter((box) => box.color === color && box.width > 300 && box.height < 2)
  // Light gray and nearly black, as in the light theme.
  const grid = lines('.8941 .8941 .9059')
  const [goal] = lines('.0941 .0941 .1059')
  expect(grid.length).toBeGreaterThan(3)
  // The name of the goal stands 8 pixels beside its line, up to the edge.
  const name = texts.find(
    (text) => Math.abs(text.y - 4 - goal!.y - goal!.height / 2) < 0.6 && text.x > goal!.x,
  )
  expect(name!.x).toBeLessThan(surface.x + surface.width)
  for (const { x, y, width, height } of grid) {
    // A tick label stands 4 pixels under its line.
    const label = texts.find((text) => text.x < x && Math.abs(text.y - 4 - y - height / 2) < 0.6)
    expect(label, `a label at ${y}`).toBeDefined()
    expect(x + width).toBeCloseTo(name!.x - 8, 0)
  }
})

test('the shapes of a chart on paper are not nested, so that every reader opens it', async ({
  page,
}) => {
  const count = 400
  const charts: ChartSpec[] = [
    { type: 'line', x: ['a', 'b', 'c'], incomplete: 2, series: [{ name: 's', values: [1, 3, 2] }] },
    {
      type: 'scatter',
      series: [
        { name: 's', points: Array.from({ length: 60 }, (_, x) => ({ x, y: (x * 7) % 9 })) },
      ],
    },
    {
      type: 'bar',
      x: Array.from({ length: count }, (_, index) => `n${index}`),
      series: [{ name: 's', values: Array.from({ length: count }, (_, index) => index % 50) }],
    } as ChartSpec,
  ]
  for (const chart of charts) {
    await open(page, chart)
    const pdf = (await page.pdf({ printBackground: true })).toString('latin1')
    // Chrome makes a form of every group; those of the page itself are always there.
    expect(pdf.match(/\/Subtype \/Form/g)?.length ?? 0, chart.type).toBeLessThan(10)
  }
})

// A true scale of the display: an emulated one rounds elements to pixels of the page.
for (const ratio of [1.25, 1.5]) {
  test(`lines are sharp on a display of scale ${ratio}, wherever the chart starts`, async ({
    baseURL,
  }) => {
    const browser = await chromium.launch({ args: [`--force-device-scale-factor=${ratio}`] })
    const page = await browser.newPage({
      baseURL,
      viewport: null,
      deviceScaleFactor: undefined,
    })
    await open(page, {
      type: 'line',
      x: ['a', 'b'],
      series: [{ name: 's', values: [0, 0] }],
      references: [{ label: 'Goal', value: 6 }],
    })
    expect(await page.evaluate(() => devicePixelRatio)).toBeCloseTo(ratio)
    for (const shift of [0, 0.3, 0.5, 0.8]) {
      await page.evaluate((padding) => (document.body.style.padding = `${padding}px`), 16 + shift)
      const [from, to] = [await middle(page, '6'), await middle(page, '0')]
      const picture = (await page.screenshot()).toString('base64')
      const column = await page.evaluate(
        async ([source, x, top, bottom]) => {
          const image = new Image()
          image.src = `data:image/png;base64,${source}`
          await image.decode()
          const canvas = document.createElement('canvas')
          const height = Math.round(Number(bottom) - Number(top))
          canvas.height = height
          const context = canvas.getContext('2d')!
          context.drawImage(image, -Math.round(Number(x)), -Math.round(Number(top)))
          return [...context.getImageData(0, 0, 1, height).data].filter((_, at) => at % 4 === 0)
        },
        [picture, (from.x + 40) * ratio, (from.y - 6) * ratio, (to.y - 6) * ratio] as const,
      )
      // White, the grid and the goal, and nothing in between.
      expect([...new Set(column)].toSorted((a, b) => a - b)).toEqual([24, 228, 255])
    }
    await browser.close()
  })
}

test('a chart that goes while it is updated leaves nothing', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto('/?type=line')
  const left = await page.evaluate(
    async (path) => {
      const { Chart, createChart } = (await import(path)) as typeof import('../src/index.ts')
      const data = { x: ['a', 'b'], series: [{ name: 's', values: [1, 2] }] }
      const place = document.body.appendChild(document.createElement('div'))
      const chart = createChart(Chart, { ...data, type: 'line' })
      chart.mount(place)
      place.querySelector<HTMLElement>('.tc-surface')!.focus()
      let count = 0
      place.addEventListener('focusout', () => {
        count++
        chart.destroy()
      })
      chart.update({ ...data, type: 'bar' })
      return [count, place.innerHTML]
    },
    `/@fs${realpathSync('src/index.ts')}`,
  )
  expect(left).toEqual([1, ''])
  expect(errors).toEqual([])
})

test('a tall chart is drawn to its end', async ({ page }) => {
  const count = 300
  await open(page, {
    type: 'bar',
    horizontal: true,
    x: Array.from({ length: count }, (_, index) => `n${index}`),
    series: [{ name: 's', values: Array.from({ length: count }, () => 5) }],
  } as ChartSpec)
  expect(await page.locator('canvas').count()).toBeGreaterThan(1)
  const last = page.locator('canvas').last()
  await last.scrollIntoViewIfNeeded()
  await expect.poll(() => isEmpty(last)).toBe(false)
  const sizes = await page
    .locator('canvas')
    .evaluateAll((nodes) => (nodes as HTMLCanvasElement[]).map((node) => node.clientHeight))
  const surface = (await page.locator('.tc-surface').boundingBox())!
  expect(sizes.reduce((sum, height) => sum + height, 0)).toBeCloseTo(surface.height, 0)
})

test('a resize never shows a stretched or empty chart', async ({ page }) => {
  await open(page, { ...bars, title: 'Bars' })
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = [] as string[])
    const watch = () => {
      const canvas = document.querySelector('canvas')!
      const { width, height } = canvas.getBoundingClientRect()
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      if (canvas.width !== width || canvas.height !== height) seen.push('stretched')
      if (data.every((value) => value === 0)) seen.push('empty')
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  })
  for (const width of [500, 420, 380, 460, 600]) {
    await page.setViewportSize({ width, height: 700 })
    await page.waitForTimeout(50)
  }
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([])
})

test('a tree with less height than it needs opens at its root, until the reader scrolls', async ({
  page,
}) => {
  await open(page, {
    type: 'tree',
    height: 200,
    nodes: [{ id: 'root' }, ...Array.from({ length: 12 }, (_, index) => ({ id: `part ${index}` }))],
    links: Array.from({ length: 12 }, (_, index) => ({
      source: `part ${index}`,
      target: 'root',
      kind: 'component' as const,
    })),
  })
  await expect(page.getByText('root', { exact: true })).toBeInViewport({ ratio: 1 })
  const scroller = page.locator('.tc-scroll')
  await scroller.evaluate((node) => (node.scrollTop = 0))
  await page.setViewportSize({ width: 500, height: 700 })
  await page.waitForTimeout(100)
  expect(await scroller.evaluate((node) => node.scrollTop)).toBe(0)
})

import { realpathSync } from 'node:fs'
import { chromium, expect, type Locator, type Page, test } from '@playwright/test'
import { stories } from '../demo/stories.ts'
import type { ChartSpec } from '../src/schema/index.ts'
import { BLUE, middle, pixel, waitUntilPainted } from './pixels.ts'
import { readPrinted } from './printed.ts'

/** In others, tests cannot print or change the pixel ratio, and a node that goes has no blur. */
const onlyChromium = { tag: '@chromium' }

const open = async (page: Page, spec: ChartSpec) => {
  await page.goto(`?spec=${encodeURIComponent(JSON.stringify(spec))}`)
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
        // 45% of the text color.
        Array.from({ length: ratio }, () => 115),
      )
    })
  })
}

test('is sharp again when the pixel ratio changes', onlyChromium, async ({ page }) => {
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

for (const type of Object.keys(stories)) {
  if (type === 'table') continue
  test(`hover and keyboard do not paint a ${type}`, async ({ page }) => {
    // As high as every first chart: when the page scrolls, those below it come near and paint.
    await page.setViewportSize({ width: 1280, height: 1300 })
    await countPaints(page)
    await page.goto(`?type=${type}`)
    const card = page.locator('section').first()
    await expect(card.locator('canvas').first()).toBeAttached()
    await waitUntilPainted(page)
    const before = await paints(page)
    expect(before).toBeGreaterThan(0)
    const plot = card.locator('.tc-surface')
    const box = (await plot.boundingBox())!
    for (let step = 1; step < 20; step++) {
      await page.mouse.move(box.x + (box.width * step) / 20, box.y + (box.height * step) / 20)
    }
    await plot.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.tc-tooltip')).toBeVisible()
    await page.keyboard.press('End')
    expect(await paints(page)).toBe(before)
  })
}

test('a graph wider than its chart scrolls to what the keyboard is at', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('?type=tree')
  const plot = page.locator('section').first().locator('.tc-surface')
  await plot.focus()
  await page.keyboard.press('End')
  const card = page.locator('section').first().locator('.tc-card', { hasText: 'Paris' })
  await expect
    .poll(async () => {
      const box = (await card.boundingBox())!
      return box.x >= 0 && box.x + box.width <= 320
    })
    .toBe(true)
  await expect(page.locator('.tc-tooltip')).toContainText('Paris')
})

test('every country is painted at its place', async ({ page }) => {
  await open(page, {
    type: 'map',
    title: 'Signups',
    legend: false,
    countries: [
      { code: 'TW', value: 10 },
      { code: 'BR', value: 10 },
    ],
  })
  await waitUntilPainted(page)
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
  await page.goto('?type=line')
  const last = page.locator('canvas').last()
  await expect(page.locator('canvas').first()).toBeAttached()
  expect(await isEmpty(page.locator('canvas').first())).toBe(false)
  expect(await isEmpty(last)).toBe(true)
  await last.scrollIntoViewIfNeeded()
  await expect.poll(() => isEmpty(last)).toBe(false)
})

test('printing paints every chart, in more detail', onlyChromium, async ({ page }) => {
  await page.goto('?type=line')
  const last = page.locator('canvas').last()
  await expect(page.locator('canvas').first()).toBeAttached()
  await page.evaluate(() =>
    window.addEventListener('beforeprint', () => {
      const canvas = [...document.querySelectorAll('canvas')].at(-1)!
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      document.body.dataset.printed = `${data.some((value) => value > 0)} ${canvas.width / canvas.clientWidth}`
    }),
  )
  // As wide as the gallery, so that its charts have the same width on paper.
  const { width } = (await page.locator('main').boundingBox())!
  await page.pdf({ width: `${width}px` })
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'true 4')
  const ratio = () => last.evaluate((node: HTMLCanvasElement) => node.width / node.clientWidth)
  await expect.poll(ratio).toBe(1)
})

test('paper has its own colors, and every mark at its label', onlyChromium, async ({ page }) => {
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
  const grid = lines('.4667 .4667 .4667')
  // Between the nearly black text of a light page and the gray of the grid.
  const [goal] = lines('.3855 .3855 .3884')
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

test('a dark page is printed without a box behind its charts', onlyChromium, async ({ page }) => {
  await open(page, bars)
  await page.addStyleTag({ content: ':root { color-scheme: dark !important }' })
  const canvas = (await page.locator('canvas').boundingBox())!
  const { boxes } = readPrinted(await page.pdf({ printBackground: true }))
  // What clears a canvas is in the file as a black box of its size, which readers show in white.
  const cleared = ({ color, width, height }: (typeof boxes)[number]) =>
    color === '0 0 0' && width > canvas.width - 5 && height > canvas.height - 5
  expect(boxes.filter(cleared)).toEqual([])
})

test('a dark page can be read on white paper', onlyChromium, async ({ page }) => {
  await open(page, { ...bars, references: [{ label: 'Goal', value: 4 }] })
  await page.addStyleTag({ content: ':root { color-scheme: dark !important }' })
  // As browsers print by default.
  const { boxes, texts } = readPrinted(await page.pdf({ printBackground: false }))
  const lines = boxes.filter(({ width, height }) => width > 300 && height < 2)
  // The goal has another color than grid and axis.
  expect(new Set(lines.map(({ color }) => color)).size).toBe(2)
  // A tick label stands 4 pixels under the line it belongs to, at its left.
  const labels = texts.filter((text) =>
    lines.some(({ x, y, height }) => text.x < x && Math.abs(text.y - 4 - y - height / 2) < 0.6),
  )
  expect(labels.length).toBeGreaterThan(3)
  for (const { color } of [...lines, ...labels]) {
    // Neither white nor black, so that it can be read on both.
    expect(Math.abs(Number(color.split(' ')[0]) - 0.5), color).toBeLessThan(0.1)
  }
})

test(
  'the shapes of a chart on paper are not nested, so that every reader opens it',
  onlyChromium,
  async ({ page }) => {
    const count = 400
    const charts: ChartSpec[] = [
      {
        type: 'line',
        x: ['a', 'b', 'c'],
        incomplete: 2,
        series: [{ name: 's', values: [1, 3, 2] }],
      },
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
      // As in most pages, so that it has another width on paper and is laid out again while printing.
      await page.addStyleTag({ content: 'section { width: 100% }' })
      const pdf = (await page.pdf({ printBackground: true })).toString('latin1')
      // Chrome makes a form of every group; those of the page itself are always there.
      expect(pdf.match(/\/Subtype \/Form/g)?.length ?? 0, chart.type).toBeLessThan(10)
    }
  },
)

// A true scale of the display: an emulated one rounds elements to pixels of the page.
for (const ratio of [1.25, 1.5]) {
  test(
    `lines are sharp on a display of scale ${ratio}, wherever the chart starts`,
    onlyChromium,
    async ({ baseURL }) => {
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
        expect([...new Set(column)].toSorted((a, b) => a - b)).toEqual([24, 222, 255])
      }
      await browser.close()
    },
  )
}

test('a chart that goes while it is updated leaves nothing', onlyChromium, async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto('?type=line')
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

test('a chart wider than a canvas can be is drawn where it is seen', async ({ page }) => {
  await page.goto('?type=kpi')
  await page.evaluate(
    async (path) => {
      const { createChart, TreeChart } = (await import(path)) as typeof import('../src/index.ts')
      const nodes = Array.from({ length: 601 }, (_, index) => ({ id: `${index}` }))
      const links = nodes
        .slice(1)
        .map(({ id }) => ({ source: id, target: '0', kind: 'driver' as const }))
      document.body.innerHTML = '<div id="tree" style="width: 800px"></div>'
      createChart(TreeChart, { nodes, links }).mount(document.querySelector('#tree')!)
    },
    `/@fs${realpathSync('src/index.ts')}`,
  )
  const { width } = (await page.locator('.tc-surface').boundingBox())!
  expect(width).toBeGreaterThan(65_535)
  const canvases = page.locator('canvas')
  const drawn = () =>
    canvases.evaluateAll((nodes) =>
      (nodes as HTMLCanvasElement[]).flatMap((node, index) => {
        if (node.width !== node.clientWidth) return []
        const { data } = node.getContext('2d')!.getImageData(0, 0, node.width, node.height)
        return data.some((value) => value > 0) ? [index] : []
      }),
    )
  const last = (await canvases.count()) - 1
  // It opens at its root, in the middle.
  await expect.poll(drawn).toContain(Math.floor(width / 2 / 2048))
  expect((await drawn()).length).toBeLessThan(4)
  await page.locator('.tc-scroll').evaluate((node) => (node.scrollLeft = node.scrollWidth))
  await expect.poll(drawn).toContain(last)
  expect((await drawn()).length).toBeLessThan(7)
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

for (const [direction, side] of [
  ['down', 'scrollLeft'],
  ['right', 'scrollTop'],
] as const) {
  test(`a tree to the ${direction} with less space than it needs opens at its root, until the reader scrolls`, async ({
    page,
  }) => {
    await open(page, {
      type: 'tree',
      height: 200,
      direction,
      nodes: [
        { id: 'root' },
        ...Array.from({ length: 12 }, (_, index) => ({ id: `part ${index}` })),
      ],
      links: Array.from({ length: 12 }, (_, index) => ({
        source: `part ${index}`,
        target: 'root',
        kind: 'component' as const,
      })),
    })
    await expect(page.getByText('root', { exact: true })).toBeInViewport({ ratio: 1 })
    const scroller = page.locator('.tc-scroll')
    expect(await scroller.evaluate((node, side) => node[side], side)).toBeGreaterThan(0)
    await scroller.evaluate((node, side) => (node[side] = 0), side)
    await page.setViewportSize({ width: 500, height: 700 })
    await page.waitForTimeout(100)
    expect(await scroller.evaluate((node, side) => node[side], side)).toBe(0)
  })
}

test('charts without styles.css keep their size', async ({ page }) => {
  await page.route('**/src/styles.css*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  )
  const heights = () =>
    page.locator('.tc').evaluateAll((all) => all.map((node) => node.scrollHeight))
  for (const type of Object.keys(stories)) {
    await page.goto(`?type=${type}`)
    await expect(page.locator('.tc canvas, .tc-table, .tc-number').first()).toBeAttached()
    const before = await heights()
    // Every growth would be a frame of its own.
    await page.evaluate(async () => {
      for (let frame = 0; frame < 10; frame++) await new Promise(requestAnimationFrame)
    })
    expect(await heights(), type).toEqual(before)
  }
})

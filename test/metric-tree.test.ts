import { expect, test, vi } from 'bun:test'
import { stories } from '../demo/stories.ts'
import { random } from '../demo/story.ts'
import { arrangeMetricTree } from '../src/charts/arrange-metric-tree.ts'
import { LINKS, NODES } from '../src/charts/graph.ts'
import { metricTreeKind } from '../src/charts/metric-tree-chart.ts'
import { toHtml } from '../src/view/element.ts'
import { drawMetricCards } from '../src/view/metric-cards.ts'
import { speak } from '../src/core/describe.ts'
import { piecesOf } from '../src/core/elbow.ts'
import type { Rect } from '../src/core/layout.ts'
import { type MetricTreeSpec, validate } from '../src/schema/index.ts'
import { context, draw, measure } from './draw.ts'

const ids = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `${index}` }))

/** Metrics that each make or drive one to three of those before, the first of which is the root. */
function randomTree(seed: number): MetricTreeSpec {
  const next = random(seed * 7919 + 13)
  const count = (most: number) => Math.floor(next() * most)
  const nodes: MetricTreeSpec['nodes'] = ids(2 + count(24)).map(({ id }) => ({
    id,
    value: count(10_000),
    ...(next() < 0.3 && { sublabel: 'Last 30 days' }),
  }))
  // From a chain to everything below the root.
  const reach = 1 + count(nodes.length)
  const shared = next() * 0.6
  const links = nodes.slice(1).flatMap((_, index) => {
    const targets = new Set([index - count(Math.min(index + 1, reach))])
    while (next() < shared && targets.size < 4) targets.add(count(index + 1))
    return [...targets].map((target) => ({
      source: `${index + 1}`,
      target: `${target}`,
      kind: next() < 0.5 ? ('component' as const) : ('driver' as const),
      ...(next() < 0.3 && { label: next() < 0.5 ? '+0.4' : 'much stronger than thought' }),
    }))
  })
  return { type: 'metric-tree', nodes, links, direction: next() < 0.5 ? 'down' : 'right' }
}

/** By how much two boxes overlap; negative is the distance between them. */
const overlap = (a: Rect, b: Rect): number =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
  )

/** More trees: TREES=20000 bun run test metric-tree */
test('in random trees no card or link is in the way of another one', () => {
  const next = random(7)
  for (let seed = 0; seed < Number(process.env.TREES ?? 400); seed++) {
    const spec = randomTree(seed)
    expect(validate(spec), `${seed}`).toMatchObject({ ok: true })
    const [width, height] = [200 + next() * 1200, 150 + next() * 900]
    const { model, drawing } = draw(metricTreeKind, spec, width, height)
    const arrangement = arrangeMetricTree(model, { width, height }, measure)
    const { boxes, wires } = arrangement
    // As high as the chart is without a height, besides its title and legend.
    const own = { width, height: model.height! - 90 }
    expect(arrangeMetricTree(model, own, measure).height, `${seed}`).toBe(own.height)
    const isDown = spec.direction === 'down'

    boxes.forEach((box, node) => {
      expect(Math.min(box.x, box.y), `${seed}`).toBeGreaterThanOrEqual(-0.01)
      expect(box.x + box.width, `${seed}`).toBeLessThanOrEqual(drawing.width + 0.01)
      expect(box.y + box.height, `${seed}`).toBeLessThanOrEqual(drawing.height + 0.01)
      for (const other of boxes.slice(node + 1)) {
        expect(overlap(box, other), `${seed}`).toBeLessThan(-10)
      }
    })
    // All else is below the root, and each metric below its targets.
    const along = ({ x, y }: Rect) => (isDown ? y : x)
    expect(boxes.filter((box) => along(box) <= along(boxes[0]!))).toHaveLength(1)

    const pieces = wires.map(({ route }) => piecesOf(route))
    wires.forEach(({ from, to, route }, link) => {
      const [first, last] = [pieces[link]![0]!, pieces[link]!.at(-1)!]
      expect(along(boxes[from]!), `${seed}`).toBeLessThan(along(boxes[to]!))
      expect(Math.abs(overlap(first, boxes[from]!)), `${seed} ${link}`).toBeLessThan(0.01)
      expect(Math.abs(overlap(last, boxes[to]!)), `${seed} ${link}`).toBeLessThan(0.01)
      const isOnly = spec.links.filter(({ source }) => source === `${to}`).length === 1
      if (isOnly) expect(route.across[0], `${seed} ${link}`).toBe(route.across[1])
      boxes.forEach((box, node) => {
        for (const piece of pieces[link]!) {
          const distance = node === from || node === to ? 0.01 : -4
          expect(overlap(piece, box), `${seed}: ${link} at ${node}`).toBeLessThan(distance)
        }
      })
      // They may cross, but none runs along another one.
      for (const other of pieces.slice(link + 1).flat()) {
        for (const piece of pieces[link]!) {
          const [near, far] = [
            Math.max(piece.width, piece.height),
            Math.max(other.width, other.height),
          ]
          if (near < 1 || far < 1 || piece.width > 0 !== other.width > 0) continue
          expect(overlap(piece, other), `${seed}: ${link}`).toBeLessThan(-3)
        }
      }
    })

    // A label takes the place of its own link only, and it can be read.
    const names = arrangement.labels.map((label): Rect => {
      const size = measure(label.label) + 8
      return { x: label.x - size / 2, y: label.y - 12, width: size, height: 16 }
    })
    names.forEach((name, index) => {
      const hidden = pieces.filter((own) => own.some((piece) => overlap(piece, name) >= 0))
      expect(hidden, `${seed}: ${index}`).toHaveLength(1)
      for (const other of names.slice(index + 1)) {
        expect(overlap(name, other), `${seed}: ${index}`).toBeLessThan(0.01)
      }
      for (const box of boxes) expect(overlap(name, box), `${seed}: ${index}`).toBeLessThan(0)
      expect(name.x, `${seed}: ${index}`).toBeGreaterThanOrEqual(0)
      expect(name.x + name.width, `${seed}: ${index}`).toBeLessThanOrEqual(drawing.width)
    })

    // Pointer and keys find every link, and from it both of its metrics.
    const [back, on] = isDown ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
    spec.links.forEach(({ source, target }, index) => {
      const link = { index, series: LINKS }
      const { x, y } = drawing.anchor(link)
      expect(drawing.find(x, y), `${seed} ${index}`).toEqual(link)
      expect(drawing.move(link, back!)).toEqual({ index: Number(target), series: NODES })
      expect(drawing.move(link, on!)).toEqual({ index: Number(source), series: NODES })
      expect(model.select(link)).toEqual({ source, target })
    })
  }
})

const component = (source: string, target: string) => ({ source, target, kind: 'component' })
const driver = (source: string, target: string) => ({ source, target, kind: 'driver' })

const product = {
  title: 'Revenue',
  compareLabel: 'Last month',
  nodes: [
    { id: 'revenue', value: 1_284_000.5, previous: 1_200_000, format: 'currency:USD' },
    { id: 'orders', label: 'Orders', sublabel: 'Last 30 days', value: 1_234_567 },
    { id: 'basket', value: null },
    { id: 'speed', label: 'Load time', description: 'At the 95th percentile' },
  ],
  links: [
    component('orders', 'revenue'),
    component('basket', 'revenue'),
    driver('speed', 'orders'),
    { ...driver('speed', 'revenue'), label: '−0.4' },
  ],
}

test('a link only looks at the links in its reach', () => {
  const nodes = ids(100)
  const links = nodes.flatMap((_, index) =>
    [-1, 0, 1, 2]
      .map((step) => Math.floor(index / 4) + step)
      .filter((target) => target >= 0 && target < index)
      .map((target) => ({ source: `${index}`, target: `${target}`, kind: 'driver' as const })),
  )
  const compare = vi.spyOn(Math, 'abs')
  draw(metricTreeKind, { nodes, links })
  // Of all links with all others at each place it is 14 million.
  expect(compare.mock.calls.length).toBeLessThan(2_000_000)
  compare.mockRestore()
})

test('says sublabels, all targets, and numbers in full', () => {
  const { model, drawing } = draw(metricTreeKind, product)
  expect(drawing.cards!.map(({ label, sublabel, value }) => [label, sublabel, value])).toEqual([
    ['revenue', undefined, '$1.28M'],
    ['Orders', 'Last 30 days', '1.23M'],
    ['basket', undefined, 'No data'],
    ['Load time', undefined, undefined],
  ])
  expect(model.table()).toEqual({
    columns: ['', 'Detail', 'Value', 'Last month', 'Change', 'Next', 'Description'],
    rows: [
      ['revenue', '–', '$1,284,000.50', '$1,200,000', '+7%', '–', '–'],
      ['Orders', 'Last 30 days', '1,234,567', '–', '–', 'Component of revenue', '–'],
      ['basket', '–', 'No data', '–', '–', 'Component of revenue', '–'],
      [
        'Load time',
        '–',
        '–',
        '–',
        '–',
        'Driver of Orders; Driver of revenue (−0.4)',
        'At the 95th percentile',
      ],
    ],
  })
  expect(speak(model.describe({ index: 1, series: NODES })!)).toContain('Last 30 days')
  const plain = { ...product, nodes: product.nodes.map(({ id }) => ({ id })) }
  expect(draw(metricTreeKind, plain).model.table().columns).toEqual(['', 'Value', 'Next'])
})

test('a card has its sublabel right below its label', () => {
  const { drawing } = draw(metricTreeKind, product)
  const html = toHtml(drawMetricCards(drawing.cards!))
  expect(html).toContain('<b>Orders</b></div><small>Last 30 days</small><strong>1.23M</strong>')
  expect(html.match(/<small>/g)).toHaveLength(1)
})

test('a card has the icon of its status beside its label, and the table says it', () => {
  const nodes = [{ id: 'a', status: 'bad' }, { id: 'b' }]
  const { model, drawing } = draw(metricTreeKind, { nodes, links: [component('b', 'a')] })
  const html = toHtml(drawMetricCards(drawing.cards!))
  expect(html).toMatch(/<b>a<\/b><svg class="tc-bad"/)
  expect(html.match(/<svg/g)).toHaveLength(1)
  expect(model.table().rows.map(([name, , status]) => [name, status])).toEqual([
    ['a', 'Off track'],
    ['b', '–'],
  ])
})

test('the name of the chart tells metrics apart that differ by their sublabel only', () => {
  const nodes = [
    { id: 'a', label: 'Revenue', sublabel: 'This month', value: 1_284_000.5 },
    { id: 'b', label: 'Revenue', sublabel: 'Last month', value: 1200 },
    { id: 'c', label: 'Orders', value: null },
  ]
  const links = [component('b', 'a'), component('c', 'a')]
  expect(draw(metricTreeKind, { nodes, links }).model.summary).toBe(
    'Revenue (This month) 1,284,000.5, Revenue (Last month) 1,200, Orders No data',
  )
})

test('metrics are wide enough for the parts of one that they share', () => {
  const parts = ['c', 'd', 'e', 'f', 'g']
  const { drawing } = draw(
    metricTreeKind,
    {
      nodes: ['top', 'a', 'b', 'shared', ...parts].map((id) => ({ id })),
      links: [
        component('a', 'top'),
        component('b', 'top'),
        driver('shared', 'a'),
        driver('shared', 'b'),
        ...parts.map((id) => component(id, 'shared')),
      ],
    },
    1200,
  )
  const [top, a, b, shared, first, , , , last] = drawing.cards!
  const endOf = ({ x, width }: Rect) => x + width
  for (const [start, end] of [
    [a!, b!],
    [shared!, shared!],
    [first!, last!],
  ]) {
    expect(start!.x).toBeCloseTo(top!.x)
    expect(endOf(end!)).toBeCloseTo(endOf(top!))
  }
})

test('all cards are as high as the fullest one, and low if none has a number', () => {
  const heights = (nodes: object[]) =>
    new Set(draw(metricTreeKind, { ...product, nodes }).drawing.cards!.map(({ height }) => height))
  const [full, ...more] = heights(product.nodes)
  expect(more).toEqual([])
  const [low] = heights(product.nodes.map(({ id }) => ({ id })))
  expect(low).toBeLessThan(full! / 2)
})

test('a metric shows all its ways to the top, and its parts but not theirs', () => {
  const { drawing } = draw(metricTreeKind, {
    nodes: ['top', 'a', 'b', 'shared', 'part', 'deep', 'other'].map((id) => ({ id })),
    links: [
      component('a', 'top'),
      component('b', 'top'),
      driver('shared', 'a'),
      driver('shared', 'b'),
      component('part', 'shared'),
      component('deep', 'part'),
      component('other', 'a'),
    ],
  })
  const lineOf = (index: number) => drawing.highlight({ index, series: LINKS })[0]
  const shown = drawing.highlight({ index: 3, series: NODES })
  const lines = shown.filter(({ kind }) => kind === 'path')
  expect(new Set(lines)).toEqual(new Set([0, 1, 2, 3, 4].map(lineOf)))
  expect(shown).toHaveLength(lines.length + 1)
})

test('the keys get everywhere', () => {
  const { nodes, links } = randomTree(5)
  const { drawing } = draw(metricTreeKind, { nodes, links })
  const start = drawing.move(null, 'ArrowDown')!
  expect(start).toEqual({ index: 0, series: NODES })
  const seen = new Map([['0 0', start]])
  for (const active of seen.values()) {
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      const next = drawing.move(active, key)!
      seen.set(`${next.series} ${next.index}`, next)
    }
  }
  expect(seen.size).toBe(nodes.length + links.length)
})

test('stands as in the picture of the owner: links go straight, and cards are over their parts', () => {
  const { chart, width } = stories['metric-tree'][0]!
  const spec = chart as MetricTreeSpec
  const { model } = draw(metricTreeKind, spec, width)
  const { boxes, wires } = arrangeMetricTree(model, { width: width!, height: 300 }, measure)
  const boxOf = (id: string) => boxes[spec.nodes.findIndex((node) => node.id === id)]!
  for (const { route } of wires) expect(route.across[0]).toBe(route.across[1])
  const [top, active, subscriptions] = ['revenue', 'dau', 'subscriptions'].map(boxOf)
  expect(active).toMatchObject({ x: top!.x, width: top!.width })
  expect(subscriptions!.x).toBe(boxOf('new').x)
  expect(subscriptions!.x + subscriptions!.width).toBeCloseTo(
    boxOf('plans').x + boxOf('plans').width,
  )
})

test('while a tree arrives, metrics wait for their links and nothing is wrong yet', () => {
  const read = (spec: Record<string, unknown>) =>
    metricTreeKind.read(spec, { ...context, loading: true })
  expect(read({ nodes: product.nodes })).toMatchObject({ issues: [], model: { empty: true } })
  const links = product.links.slice(0, 1)
  const { model, issues } = read({ nodes: product.nodes, links })
  expect(issues).toEqual([])
  expect(model.table().rows.map(([name]) => name)).toEqual(['revenue', 'Orders'])
})

test.each<[string, object, string, RegExp, RegExp]>([
  [
    'two on top',
    { links: product.links.slice(1, 3) },
    'links',
    /^"revenue" and "orders" have no target$/,
    /but the top one to what it is a part of .* With several on top, use a network/,
  ],
  [
    'a circle of drivers',
    { links: [...product.links, driver('orders', 'speed')] },
    'links',
    /"orders" → "speed"|"speed" → "orders"/,
    /use a network for metrics that act on each other/,
  ],
  [
    'another status',
    { nodes: [{ id: 'revenue', status: 'red' }], links: [] },
    'nodes[0].status',
    /is "red"/,
    /good, warning or bad/,
  ],
  [
    'a sublabel that is no text',
    { nodes: [{ id: 'revenue', sublabel: 30 }], links: [] },
    'nodes[0].sublabel',
    /is 30/,
    /Use a string/,
  ],
])('explains %s', (_, wrong, path, message, fix) => {
  const result = validate({ type: 'metric-tree', ...product, ...wrong })
  const errors = result.ok ? [] : result.errors
  expect(errors.map((error) => error.path)).toEqual([path])
  expect(errors[0]!.message).toMatch(message)
  expect(errors[0]!.fix).toMatch(fix)
})

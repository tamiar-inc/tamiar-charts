import { expect, test } from 'bun:test'
import { stories } from '../demo/stories.ts'
import { flowKind } from '../src/charts/flow-kind.ts'
import { LINKS, NODES } from '../src/charts/graph.ts'
import { networkKind } from '../src/charts/network-chart.ts'
import { treeKind } from '../src/charts/tree-chart.ts'
import { speak } from '../src/core/describe.ts'
import {
  assignLayers,
  type Edge,
  findCycle,
  placeLayers,
  withoutCycles,
} from '../src/core/layers.ts'
import { elbowPath, placeLanes } from '../src/core/elbow.ts'
import { placeTree } from '../src/core/place-tree.ts'
import { routeAt } from '../src/core/route.ts'
import { spread } from '../src/core/spread.ts'
import { type TreeSpec, validate } from '../src/schema/index.ts'
import { toHtml } from '../src/view/element.ts'
import { drawCards } from '../src/view/cards.ts'
import { context, draw, measure, only } from './draw.ts'

test('a node comes after everything that leads to it', () => {
  const edges: Edge[] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [2, 3],
  ]
  expect(assignLayers(5, edges)).toEqual([0, 1, 2, 3, 0])
  expect(findCycle(4, edges)).toBeNull()
  expect(findCycle(4, [...edges, [3, 1]])).toEqual([1, 2, 3])
  // Only the link that closes the circle turns around, so what was there stays in place.
  expect(withoutCycles(4, [...edges, [3, 1]])).toEqual([...edges, [1, 3]])
})

test('things move apart around their middle, whatever their sizes', () => {
  expect(spread([50, 50], 10, 0, 100)).toEqual([45, 55])
  expect(spread([50, 50, 10], [10, 30, 10], 0, 100)).toEqual([40, 60, 10])
  expect(spread([0, 0], 10, 0, 100)).toEqual([5, 15])
})

test('a link over several layers passes beside the nodes in between', () => {
  const edges: Edge[] = [
    [0, 1],
    [1, 2],
    [0, 2],
  ]
  const { centers, ways } = placeLayers({
    layers: assignLayers(3, edges),
    sizes: [40, 40, 40],
    edges,
    edgeSizes: [10, 10, 10],
    gap: 12,
    length: 200,
  })
  expect(ways[2]).toHaveLength(1)
  expect(Math.abs(ways[2]![0]! - centers[1]!)).toBeGreaterThanOrEqual(20 + 12 + 5 - 1e-6)
})

test('nodes keep their order in a chart of any height, and equal ones the given order', () => {
  const values = [420, 310, 240, 130, 60, 60, 7]
  const ranked = {
    nodes: ['home', ...values.keys()].map((id) => ({ id: `${id}` })),
    links: values.map((value, index) => ({ source: 'home', target: `${index}`, value })),
  }
  const orderAt = (spec: { nodes: object[] }, height: number) => {
    const { drawing } = draw(flowKind('sankey'), spec, 600, height)
    const at = spec.nodes.map((_, index) => drawing.anchor({ index, series: NODES }))
    return at.map((_, index) => index).sort((a, b) => at[a]!.x - at[b]!.x || at[a]!.y - at[b]!.y)
  }
  const paths = stories.sankey.filter(({ name }) => /^(three|five) pages$/.test(name))
  expect(paths).toHaveLength(2)
  const charts = paths.map(({ chart }) => chart as unknown as typeof ranked)
  for (let height = 180; height < 520; height += 7) {
    expect(orderAt(ranked, height), `${height}`).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    for (const chart of charts) expect(orderAt(chart, height)).toEqual(orderAt(chart, 320))
  }
})

const flow = {
  nodes: [
    { id: 'a', value: 100, stopped: 30 },
    { id: 'b' },
    { id: 'c', label: 'Other', other: true },
  ],
  links: [
    { source: 'a', target: 'b', value: 50 },
    { source: 'a', target: 'c', value: 20 },
  ],
}

test('bars and links of a path are as high as they have people', () => {
  const { model, drawing } = draw(flowKind('sankey'), flow)
  const bars = only(drawing.marks, 'box').filter(({ width }) => width === 10)
  expect(bars.map(({ height }) => height / bars[0]!.height)).toEqual([1, 0.5, 0.2])
  expect(bars.map(({ fill }) => fill)).toEqual([
    'var(--tc-c1)',
    'var(--tc-c1)',
    'var(--tc-c-other)',
  ])
  const [stub] = only(drawing.marks, 'box').filter(({ width }) => width === 8)
  expect(stub!.height / bars[0]!.height).toBeCloseTo(0.3)
  // Links and stops take the whole height of the bar, one below the other.
  expect(stub!.y + stub!.height).toBeCloseTo(bars[0]!.y + bars[0]!.height)
  expect(model.table().rows).toEqual([
    ['a', '100', 'b 50; Other 20; Stopped here 30'],
    ['b', '50', '–'],
    ['Other', '20', '–'],
  ])
})

test('nodes and links are found by pointer and keys, and selected by their ids', () => {
  for (const type of ['sankey', 'funnel-flow'] as const) {
    const { model, drawing } = draw(flowKind(type), flow)
    const link = { index: 0, series: LINKS }
    for (const active of [...[0, 1, 2].map((index) => ({ index, series: NODES })), link]) {
      const { x, y } = drawing.anchor(active)
      expect(drawing.find(x, y), `${type} ${active.series} ${active.index}`).toEqual(active)
    }
    const first = drawing.move(null, 'ArrowRight')
    expect(first).toEqual({ index: 0, series: NODES })
    const next = drawing.move(first, 'ArrowRight')!
    expect(next.series).toBe(LINKS)
    const other = drawing.move(next, 'ArrowDown') ?? next
    expect(other.index).not.toBe(next.index)
    expect(drawing.move(link, 'ArrowRight')).toEqual({ index: 1, series: NODES })
    expect(drawing.move(link, 'ArrowLeft')).toEqual(first)
    expect(model.select(link)).toEqual({ source: 'a', target: 'b' })
    expect(model.select({ index: 2, series: NODES })).toEqual({ id: 'c' })
    expect(model.describe(link)).toEqual({
      title: 'a → b',
      rows: [{ name: 'Value', value: '50', change: '50% of a' }],
    })
  }
})

test('many nodes are no error', () => {
  const nodes = Array.from({ length: 150_000 }, (_, index) => ({ id: `${index}`, value: 1 }))
  expect(draw(networkKind, { nodes }).drawing.cards).toHaveLength(150_000)
  expect(draw(flowKind('funnel-flow'), { nodes }).drawing.cards).toHaveLength(150_000)
  expect(draw(flowKind('sankey'), { nodes }).drawing.labels).toHaveLength(150_000)
})

test('steps of a funnel with paths say how many of the first are left', () => {
  const { model, drawing } = draw(flowKind('funnel-flow'), {
    nodes: [
      { id: 'cart', value: 200, step: 1, stopped: 120 },
      { id: 'login', value: 30 },
      { id: 'order', value: 80, step: 2 },
    ],
    links: [
      { source: 'cart', target: 'order', value: 50 },
      { source: 'cart', target: 'login', value: 30 },
      { source: 'login', target: 'order', value: 30 },
    ],
  })
  expect(drawing.cards!.map(({ badge, value, note }) => [badge, value, note])).toEqual([
    ['1', '200', undefined],
    [undefined, '30', undefined],
    ['2', '80', '40%'],
  ])
  expect(model.describe({ index: 2, series: NODES })).toMatchObject({ note: 'Step 2' })
})

test('steps stand one after the other, also where no link says so', () => {
  const at = (links: object[]) => {
    const nodes = [
      { id: 'buy', step: 3 },
      { id: 'visit', step: 1 },
      { id: 'cart', step: 2 },
    ].map((node) => ({ ...node, value: 100 }))
    const { drawing } = draw(flowKind('funnel-flow'), { nodes, links })
    const [buy, visit, cart] = drawing.cards!.map(({ x }) => x)
    return [visit!, cart!, buy!]
  }
  for (const links of [[], [{ source: 'visit', target: 'cart', value: 50 }]]) {
    const columns = at(links)
    expect(new Set(columns).size).toBe(3)
    expect(columns).toEqual(columns.toSorted((a, b) => a - b))
  }
})

test('while a graph arrives, nodes wait for their links and sums for the last one', () => {
  const kind = flowKind('sankey')
  const read = (spec: Record<string, unknown>) => kind.read(spec, { ...context, loading: true })
  expect(read({ nodes: flow.nodes }).model.empty).toBe(true)
  const { model, issues } = read({ nodes: flow.nodes, links: flow.links.slice(0, 1) })
  expect(issues).toEqual([])
  expect(model.table().rows.map(([name, value]) => [name, value])).toEqual([
    ['a', '100'],
    ['b', '–'],
  ])
})

const tree = {
  nodes: [
    { id: 'revenue', value: 110, previous: 100, status: 'good', format: 'currency:USD' },
    { id: 'orders', value: null },
    {
      id: 'speed',
      value: 0.2,
      previous: 0.25,
      format: 'percent',
      description: 'At the 95th percentile',
    },
  ],
  links: [
    { source: 'orders', target: 'revenue', kind: 'component' },
    { source: 'speed', target: 'orders', kind: 'driver', label: '+0.4' },
  ],
}

test('a tree grows from its root, and says value, change, status and kind of link', () => {
  const { model, drawing } = draw(treeKind, tree)
  const { cards = [], marks } = drawing
  expect(cards[0]!.y).toBeLessThan(cards[1]!.y)
  expect(cards[1]!.y).toBeLessThan(cards[2]!.y)
  expect(cards[0]).toMatchObject({ value: '$110', status: 'good', change: { text: '+10%' } })
  expect(cards[1]).toMatchObject({ value: 'No data', quiet: true })
  expect(only(marks, 'path').filter(({ dash }) => dash)).toHaveLength(1)
  expect(model.table()).toEqual({
    columns: ['', 'Value', 'Previous period', 'Change', 'Status', 'Next', 'Description'],
    rows: [
      ['revenue', '$110', '$100', '+10%', 'On track', '–', '–'],
      ['orders', 'No data', '–', '–', '–', 'Component of revenue', '–'],
      ['speed', '20%', '25%', '−5 pp', '–', 'Driver of orders (+0.4)', 'At the 95th percentile'],
    ],
  })
  // What the tooltip shows is spoken too.
  expect(speak(model.describe({ index: 2, series: NODES })!)).toBe(
    'speed. Value 20%. Previous period 25% −5 pp. At the 95th percentile',
  )
  // From the root, the keys go the same way as the tree.
  const toRight = draw(treeKind, { ...tree, direction: 'right' }).drawing
  expect(toRight.cards![0]!.x).toBeLessThan(toRight.cards![1]!.x)
  for (const [{ move }, key] of [
    [drawing, 'ArrowDown'],
    [toRight, 'ArrowRight'],
  ] as const) {
    const link = move({ index: 0, series: NODES }, key)!
    expect(link).toEqual({ index: 0, series: LINKS })
    expect(move(link, key)).toEqual({ index: 1, series: NODES })
  }
})

test('cards of trees and networks have room for a sublabel if one has it', () => {
  const nodes = tree.nodes.map((node, index) => ({
    ...node,
    ...(index === 0 && { sublabel: 'This year' }),
  }))
  for (const kind of [treeKind, networkKind]) {
    const [plain, full] = [tree, { ...tree, nodes }].map((spec) => draw(kind, spec))
    const heights = full!.drawing.cards!.map(({ height }) => height)
    expect(new Set(heights)).toEqual(new Set([plain!.drawing.cards![0]!.height + 14]))
    expect(full!.model.height!).toBeGreaterThan(plain!.model.height!)
    const html = toHtml(drawCards(full!.drawing.cards!))
    expect(html.match(/<small>This year<\/small>/g)).toHaveLength(1)
    expect(full!.model.table().columns.slice(0, 3)).toEqual(['', 'Detail', 'Value'])
  }
})

test('a type that an error advises takes the same nodes', () => {
  const nodes = [{ id: 'a', sublabel: 'Today', status: 'good' }, { id: 'b' }]
  const links = [{ source: 'b', target: 'a', kind: 'driver' }]
  for (const type of ['metric-tree', 'tree', 'network']) {
    expect(validate({ type, nodes, links }), type).toMatchObject({ ok: true })
  }
})

test('every parent is over the middle of its children, and no two families share their space', () => {
  // 0 has 1 and 2 with three children each, and 3 to 7 without any.
  const edges: Edge[] = [
    ...[1, 2, 3, 4, 5, 6, 7].map((child): Edge => [0, child]),
    ...[8, 9, 10].map((child): Edge => [1, child]),
    ...[11, 12, 13].map((child): Edge => [2, child]),
  ]
  const layers = assignLayers(14, edges)
  const places = placeTree(layers, edges)
  expect(Math.min(...places)).toBe(0)
  expect(places[0]).toBe((places[1]! + places[7]!) / 2)
  expect(places[1]).toBe(places[9])
  expect(places[2]).toBe(places[12])
  for (const layer of [1, 2]) {
    const own = places.filter((_, node) => layers[node] === layer)
    own.slice(1).forEach((place, index) => {
      expect(place - own[index]!).toBeGreaterThanOrEqual(1)
    })
  }
  // While a tree arrives, there can be several.
  expect(placeTree([0, 0, 1], [[1, 2]])).toEqual([0, 1, 1])
})

test('links of trees and networks go straight and turn in arcs, found where they are drawn', () => {
  for (const [type, direction] of [
    ['tree', 'down'],
    ['tree', 'right'],
    ['network', undefined],
  ] as const) {
    const { chart } = stories[type][0]!
    const { drawing } = draw(type === 'tree' ? treeKind : networkKind, {
      ...chart,
      direction,
    })
    const paths = only(drawing.marks, 'path').filter(({ stroke }) => stroke)
    expect(paths.map(({ path }) => path).join('')).toMatch(/^[MLA\d\s.e-]+$/)
    ;(chart as TreeSpec).links.forEach((_, index) => {
      const link = { index, series: LINKS }
      const { x, y } = drawing.anchor(link)
      expect(drawing.find(x, y), `${type} ${direction}`).toEqual(link)
    })
  }
})

test('what the links of one parent share is drawn once, as dashes take long', () => {
  const nodes = Array.from({ length: 451 }, (_, index) => ({ id: `${index}` }))
  const links = nodes.slice(1).map(({ id }) => ({ source: id, target: '0', kind: 'driver' }))
  for (const direction of ['down', 'right'] as const) {
    const { drawing } = draw(treeKind, { nodes, links, direction })
    const lines = only(drawing.marks, 'path').filter(({ stroke }) => stroke)
    expect(lines).toHaveLength(1)
    const [from, ...cards] = drawing.cards!
    const isDown = direction === 'down'
    const ends = cards.map(({ x, y, width, height }) =>
      isDown ? `${x + width / 2} ${y}` : `${x} ${y + height / 2}`,
    )
    const ways = lines[0]!.path.split('M').slice(1)
    expect(ways.map((way) => way.split('L').at(-1)).toSorted()).toEqual(ends.toSorted())

    let length = 0
    for (const way of ways) {
      const corners = way
        .split(/[LA]/)
        .map((step) => step.split(' ').slice(-2).map(Number) as [number, number])
      corners.slice(1).forEach(([x, y], index) => {
        length += Math.hypot(x - corners[index]![0], y - corners[index]![1])
      })
    }
    // From the first card to the last, and from there to each.
    const between = isDown ? cards[0]!.y - from!.y : cards[0]!.x - from!.x
    expect(length).toBeLessThan((isDown ? drawing.width : drawing.height) + 450 * between)
  }
})

test('links turn in lanes of their own, so that parallel ones do not cross', () => {
  const lanes = placeLanes(
    [
      { from: 0, to: 100 },
      { from: 20, to: 120 },
      { from: 300, to: 200 },
      { from: 50, to: 50 },
    ],
    0,
    30,
  )
  expect(lanes).toEqual([20, 10, 10, 15])
  const elbow = { direction: 'right', start: 0, end: 30, across: [0, 4], lanes: [10] } as const
  expect(elbowPath({ ...elbow, across: [0, 4], lanes: [10] })).toBe(
    'M0 0L8 0A2 2 0 0 1 10 2L10 2A2 2 0 0 0 12 4L30 4',
  )
})

test('a network shows a circle, with every arrow at its target', () => {
  const { drawing } = draw(networkKind, {
    nodes: [{ id: 'a' }, { id: 'b' }],
    links: [
      { source: 'a', target: 'b', kind: 'driver' },
      { source: 'b', target: 'a', kind: 'driver' },
    ],
  })
  const [a, b] = drawing.cards!
  const arrows = only(drawing.marks, 'path').filter(({ fill }) => fill)
  expect(arrows.map(({ x }) => x)).toEqual([b!.x, a!.x + a!.width])
})

test('cards never lie on each other, and links end at them, at any size', () => {
  for (const type of ['funnel-flow', 'tree', 'network'] as const) {
    const kind = type === 'funnel-flow' ? flowKind(type) : type === 'tree' ? treeKind : networkKind
    for (const { name, chart } of stories[type]) {
      if (['empty', 'loading', 'error', 'invalid'].includes(name)) continue
      for (const [width, height] of [
        [248, 120],
        [900, 500],
      ] as const) {
        const {
          cards = [],
          width: total,
          height: high,
        } = draw(kind as never, chart, width, height).drawing
        cards.forEach((card, index) => {
          expect(card.x + card.width).toBeLessThanOrEqual(total + 0.01)
          expect(Math.min(card.y, high - card.y - card.height)).toBeGreaterThanOrEqual(-0.01)
          for (const other of cards.slice(index + 1)) {
            const apart =
              card.x + card.width <= other.x ||
              other.x + other.width <= card.x ||
              card.y + card.height <= other.y + 0.01 ||
              other.y + other.height <= card.y + 0.01
            expect(apart, `${type} ${name}: ${card.label} and ${other.label}`).toBe(true)
          }
        })
      }
    }
  }
})

test('a place on a curve is found from its x', () => {
  const route = { x: [0, 100, 140, 200], y: [0, 50, 50, 10], width: 4 }
  expect([0, 50, 100, 120, 200].map((x) => Math.round(routeAt(route, x)!))).toEqual([
    0, 25, 50, 50, 10,
  ])
  expect(routeAt(route, 201)).toBeNull()
})

test('links that run back or cross all have their label, and none lies on another', () => {
  const back = [
    ['a', 'b'],
    ['b', 'a'],
  ]
  const crossing = [
    ['a', 'c'],
    ['a', 'd'],
    ['b', 'c'],
    ['b', 'd'],
  ]
  for (const pairs of [back, crossing]) {
    const { labels = [] } = draw(
      networkKind,
      {
        nodes: [...new Set(pairs.flat())].toSorted().map((id) => ({ id })),
        links: pairs.map(([source, target]) => ({ source, target, kind: 'driver', label: '+0.5' })),
      },
      568,
    ).drawing
    expect(labels).toHaveLength(pairs.length)
    labels.forEach(({ x, y }, index) => {
      for (const other of labels.slice(index + 1)) {
        const apart = Math.abs(x - other.x) > measure('+0.5') || Math.abs(y - other.y) > 14 - 1e-6
        expect(apart).toBe(true)
      }
    })
  }
})

test.each<[string, object, string, RegExp]>([
  [
    'a link to nobody',
    { type: 'sankey', nodes: [{ id: 'a' }], links: [{ source: 'a', target: 'b', value: 1 }] },
    'links[0].target',
    /id of a node/,
  ],
  [
    'more people than came',
    { type: 'sankey', nodes: [{ id: 'a', value: 5, stopped: 6 }], links: [] },
    'nodes[0].value',
    /Correct/,
  ],
  [
    'a circle of people',
    {
      type: 'funnel-flow',
      nodes: [{ id: 'a' }, { id: 'b' }],
      links: [
        { source: 'a', target: 'b', value: 1 },
        { source: 'b', target: 'a', value: 1 },
      ],
    },
    'links',
    /node of its own/,
  ],
  [
    'a step that is missing',
    { type: 'funnel-flow', nodes: [{ id: 'a', step: 2 }], links: [] },
    'nodes[0].step',
    /1, 2, 3/,
  ],
  [
    'a step with more people than the one before',
    {
      type: 'funnel-flow',
      nodes: [
        { id: 'visit', value: 100, step: 1 },
        { id: 'cart', value: 300, step: 2 },
      ],
      links: [{ source: 'visit', target: 'cart', value: 80 }],
    },
    'nodes[1].value',
    /sankey/,
  ],
  [
    'a way to a step past the one before',
    {
      type: 'funnel-flow',
      nodes: [
        { id: 'visit', value: 100, step: 1 },
        { id: 'direct', value: 10 },
        { id: 'cart', value: 90, step: 2 },
      ],
      links: [
        { source: 'visit', target: 'cart', value: 80 },
        { source: 'direct', target: 'cart', value: 10 },
      ],
    },
    'links',
    /every way to it has to pass "visit"/,
  ],
  [
    'a way back to an earlier step',
    {
      type: 'funnel-flow',
      nodes: [
        { id: 'first', value: 100, step: 1 },
        { id: 'between' },
        { id: 'second', value: 80, step: 2 },
      ],
      links: [
        { source: 'second', target: 'between', value: 80 },
        { source: 'between', target: 'first', value: 80 },
      ],
    },
    'links',
    /order in which/,
  ],
  [
    'two nodes with one id',
    { type: 'tree', nodes: [{ id: 'a' }, { id: 'a' }], links: [] },
    'nodes[1].id',
    /unique/,
  ],
  [
    'a tree that is the wrong way around',
    {
      type: 'tree',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      links: [
        { source: 'a', target: 'b', kind: 'component' },
        { source: 'a', target: 'c', kind: 'component' },
      ],
    },
    'links',
    /Swap them/,
  ],
  [
    'two roots',
    { type: 'tree', nodes: [{ id: 'a' }, { id: 'b' }], links: [] },
    'links',
    /all nodes but one/,
  ],
  [
    'a link without a kind',
    {
      type: 'network',
      nodes: [{ id: 'a' }, { id: 'b' }],
      links: [{ source: 'a', target: 'b' }],
    },
    'links[0].kind',
    /component/,
  ],
  [
    'another status',
    { type: 'network', nodes: [{ id: 'a', status: 'red' }], links: [] },
    'nodes[0].status',
    /good/,
  ],
])('explains %s', (_, spec, path, fix) => {
  const result = validate(spec)
  const errors = result.ok ? [] : result.errors
  expect(errors.map((error) => error.path)).toEqual([path])
  expect(errors[0]!.fix).toMatch(fix)
})

test('a metric without a value keeps its null', () => {
  const spec = {
    type: 'network',
    nodes: [{ id: 'a', value: null, previous: null }],
    links: [],
  }
  expect(validate(spec)).toEqual({
    ok: true,
    spec: { type: 'network', nodes: [{ id: 'a', value: null }], links: [] },
  })
})

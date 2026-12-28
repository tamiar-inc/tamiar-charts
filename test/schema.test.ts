import { expect, test } from 'bun:test'
import { stories } from '../demo/stories.ts'
import { type ChartSpec, type ChartType, jsonSchema, validate } from '../src/schema/index.ts'

const line = {
  type: 'line',
  x: ['2026-01-01', '2026-01-02', '2026-01-03'],
  series: [{ name: 'Pro', values: [1, null, 3] }],
}

const errors = (input: unknown) => {
  const result = validate(input)
  return result.ok ? [] : result.errors
}

test('accepts what the gallery draws', () => {
  const broken = new Set(['invalid', 'loading', 'empty'])
  for (const list of Object.values(stories)) {
    for (const { name, chart } of list) {
      if (broken.has(name) || chart.error) continue
      expect(validate(chart), `${chart.type}: ${name}`).toMatchObject({ ok: true })
    }
  }
})

test('drops null options, keeps null data', () => {
  const result = validate({ ...line, title: null, series: [{ ...line.series[0], previous: null }] })
  expect(result).toEqual({ ok: true, spec: line })
  expect(validate({ type: 'kpi', value: null })).toEqual({
    ok: true,
    spec: { type: 'kpi', value: null },
  })
})

test.each<[string, unknown, string, RegExp]>([
  ['not an object', 'line', '', /Pass an object/],
  ['no type', { x: [] }, 'type', /Use one of line, area, bar, slope, kpi/],
  ['a type of another library', { type: 'LineChart' }, 'type', /line/],
  ['a missing prop', { type: 'line', x: [] }, 'series', /an array/],
  ['a misspelled prop', { ...line, titel: 'A' }, 'titel', /Did you mean title/],
  ['an unknown prop', { ...line, smooth: true }, 'smooth', /Remove it/],
  ['y next to a given x', { ...line, y: [1, 2] }, 'y', /Remove it/],
  ['a height in words', { ...line, height: 'tall' }, 'height', /pixels, e\.g\. 320, or leave/],
  ['a tiny height', { ...line, height: 20 }, 'height', /at least 80/],
  ['a flag in words', { ...line, legend: 'yes' }, 'legend', /true or false/],
  ['a title that is not text', { ...line, title: 5 }, 'title', /Use a string/],
  ['a wrong x format', { ...line, xFormat: 'day' }, 'xFormat', /date/],
  ['half a period', { ...line, incomplete: 0.5 }, 'incomplete', /count/],
  ['series that are not a list', { ...line, series: 'Pro' }, 'series', /\{name, values\}/],
  [
    'a reference without a label',
    { ...line, references: [{ value: 1 }] },
    'references[0]',
    /label/,
  ],
  ['a missing value', { type: 'kpi' }, 'value', /or null if there is no value/],
  ['missing rows of a heatmap', { type: 'heatmap', x: [1], y: [1] }, 'values', /array of rows/],
  [
    'null for people of whom the number is not known',
    { type: 'sankey', nodes: [{ id: 'a', value: null }], links: [] },
    'nodes[0].value',
    /^Give a number, or leave it out/,
  ],
  [
    'a comparison in words',
    { type: 'kpi', value: 1, previous: 'none' },
    'previous',
    /leave it out/,
  ],
  ['a color by name', { ...line, colors: { Pro: 'primary' } }, 'colors.Pro', /1 to 8/],
  ['a variable', { ...line, colors: { Pro: 'var(--brand)' } }, 'colors.Pro', /1 to 8/],
  ['a hex color of 5 digits', { ...line, colors: { Pro: '#12345' } }, 'colors.Pro', /1 to 8/],
  [
    'an hour that is there twice',
    {
      ...line,
      x: ['2026-10-25T02:00+02:00', '2026-10-25T02:00+01:00', '2026-10-25T03:00+01:00'],
    },
    'x[1]',
    /UTC/,
  ],
  ['a prop of another type', { ...line, horizontal: true }, 'horizontal', /Remove it/],
  [
    'a number as text',
    { ...line, series: [{ name: 'Pro', values: [1, '2', 3] }] },
    'series[0].values[1]',
    /without quotes: 2/,
  ],
  ['a wrong format', { ...line, format: 'usd' }, 'format', /currency:USD/],
  ['a wrong currency', { ...line, format: 'currency:dollar' }, 'format', /ISO 4217/],
  [
    'too few values',
    { ...line, series: [{ name: 'Pro', values: [1, 2] }] },
    'series[0].values',
    /one per x/,
  ],
  [
    'two series with one name',
    { ...line, series: [line.series[0], line.series[0]] },
    'series[1].name',
    /unique/,
  ],
  ['a date twice', { ...line, x: ['2026-01-01', '2026-01-01', '2026-01-02'] }, 'x[1]', /once/],
  ['an impossible date', { ...line, x: ['2026-02-27', '2026-02-28', '2026-02-29'] }, 'x[2]', /ISO/],
  ['a color for nobody', { ...line, colors: { Free: 1 } }, 'colors.Free', /"Pro"/],
  ['a palette color out of range', { ...line, colors: { Pro: 9 } }, 'colors.Pro', /1 to 8/],
  ['CSS that is not a color', { ...line, colors: { Pro: 'url(//x)' } }, 'colors.Pro', /1 to 8/],
  ['a reference to nowhere', { ...line, references: [{ label: 'A' }] }, 'references[0]', /or/],
  [
    'a reference outside of x',
    { ...line, references: [{ label: 'A', x: '2027-01-01' }] },
    'references[0].x',
    /between/,
  ],
  ['more unfinished periods than x', { ...line, incomplete: 4 }, 'incomplete', /last x/],
  ['a slope with three x', { ...line, type: 'slope' }, 'x', /exactly two/],
  [
    'a negative part of a stacked area',
    { ...line, type: 'area', stacked: true, series: [{ name: 'Pro', values: [1, -1, 1] }] },
    'series[0].values[1]',
    /stacked bar/,
  ],
  [
    'a comparison in a stack',
    {
      ...line,
      type: 'bar',
      stacked: true,
      series: [{ name: 'Pro', values: [1, 1, 1], previous: [1, 1, 1] }],
    },
    'series[0].previous',
    /Remove/,
  ],
  [
    'a wrong date among the rows of a heatmap',
    {
      type: 'heatmap',
      x: [0, 1],
      y: ['2026-01-01', 'Jan 2', '2026-01-03'],
      values: [
        [1, 2],
        [1, 2],
        [1, 2],
      ],
    },
    'y[1]',
    /ISO date/,
  ],
  [
    'a wrong date in the x of a trend',
    { type: 'kpi', value: 1, trend: [1, 2, 3], x: ['2026-01', '2026-02', 'March'] },
    'x[2]',
    /ISO date/,
  ],
  [
    'a trend that does not match x',
    { type: 'kpi', value: 1, trend: [1], x: ['a', 'b'] },
    'trend',
    /per x/,
  ],
])('explains %s', (_, input, path, fix) => {
  const found = errors(input)
  expect(found.map((error) => error.path)).toEqual([path])
  expect(found[0]!.fix).toMatch(fix)
  expect(found[0]!.message.length).toBeGreaterThan(8)
})

test('advice on missing data names all that its items need', () => {
  type Shape = { required: string[]; properties: Record<string, { items?: Partial<Shape> }> }
  for (const type of Object.keys(stories) as ChartType[]) {
    const { required, properties } = jsonSchema(type) as Shape
    const data = required.filter((key) => key !== 'type')
    const found = errors({ type })
    expect(found.map(({ path }) => path).sort(), type).toEqual(data.sort())
    for (const { path, message, fix } of found) {
      expect(message).toBe(`${path} is missing`)
      const names = properties[path]!.items?.required ?? []
      expect(fix.match(/\w+/g), `${type}: ${path}`).toEqual(expect.arrayContaining(names))
    }
  }
})

test('a table has a cell per column, in the format of the column', () => {
  const table = {
    type: 'table',
    columns: [{ label: 'Day' }, { label: 'Share', format: 'percent' }],
  }
  expect(validate({ ...table, rows: [['2026-01-01', null]] })).toMatchObject({ ok: true })
  expect(errors({ ...table, rows: [['2026-01-01']] })).toMatchObject([
    { path: 'rows[0]', message: 'rows[0] has 1 cells but columns has 2' },
  ])
  expect(errors({ ...table, rows: [['a', 1, 2]] })).toMatchObject([{ path: 'rows[0]' }])
  expect(errors({ ...table, rows: [['a', true]] })).toMatchObject([{ path: 'rows[0][1]' }])
})

test('names in colors and unfinished periods are checked in every type that has them', () => {
  const colors = { b: 1 }
  const quartiles = { min: 1, q1: 1, median: 1, q3: 1, max: 1 }
  const cohort = { x: [0, 1], series: [{ name: 'a', size: 5, values: [5, null], incomplete: 2 }] }
  const found = [
    { type: 'pie', colors, parts: [{ label: 'a', value: 1 }] },
    { type: 'proportion-bar', colors, parts: [{ label: 'a', value: 1 }] },
    { type: 'scatter', colors, series: [{ name: 'a', points: [] }] },
    { type: 'boxplot', incomplete: 2, boxes: [{ label: 'a', ...quartiles }] },
    { type: 'retention-heatmap', ...cohort },
    { type: 'retention-curve', colors, ...cohort },
  ].map((spec) => errors(spec).map(({ path }) => path))
  expect(found).toEqual([
    ['colors.b'],
    ['colors.b'],
    ['colors.b'],
    ['incomplete'],
    ['series[0].incomplete'],
    ['colors.b', 'series[0].incomplete'],
  ])
})

test('reports every error at once', () => {
  const found = errors({ type: 'line', x: 'a', series: [{ name: 1, values: [true] }] })
  expect(found.map((error) => error.path)).toEqual(['x', 'series[0].name', 'series[0].values[0]'])
})

test('exports JSON Schema for one type and for all', () => {
  const one = jsonSchema('kpi') as { required: string[]; properties: object }
  expect(one.required).toEqual(['type', 'value'])
  const all = jsonSchema() as { oneOf: { properties: { type: { const: ChartType } } }[] }
  expect(all.oneOf.map((schema) => schema.properties.type.const)).toEqual(Object.keys(stories))
})

test('JSON Schema has no limits that say nothing', () => {
  expect(JSON.stringify(jsonSchema())).not.toMatch(/9007199254740991|propertyNames/)
})

test('specs are plain data', () => {
  const spec: ChartSpec = { type: 'bar', x: ['a'], series: [{ name: 's', values: [1] }] }
  expect(validate(JSON.parse(JSON.stringify(spec)))).toEqual({ ok: true, spec })
})

test('times that differ by less than a second are different', () => {
  const x = ['2026-01-01T00:00:00.250Z', '2026-01-01T00:00:00.750Z', '2026-01-01T00:00:01Z']
  expect(validate({ ...line, x })).toMatchObject({ ok: true })
})

test('what decides the look of a chart comes before its data', () => {
  const look =
    'format height direction xFormat incomplete stacked horizontal cumulative interval total sizeFormat'
  const dataProps = new Set([
    'x',
    'series',
    'value',
    'parts',
    'countries',
    'steps',
    'boxes',
    'bins',
    'nodes',
    'columns',
  ])
  for (const type of Object.keys(stories) as ChartType[]) {
    const { properties } = jsonSchema(type) as { properties: object }
    const keys = Object.keys(properties)
    const data = keys.findIndex((key) => dataProps.has(key))
    expect(data, type).toBeGreaterThan(1)
    expect(keys.slice(0, 2)).toEqual(['type', 'title'])
    for (const key of look.split(' ')) {
      // The x of a KPI only names the points of its trend.
      if (type === 'kpi' && key === 'xFormat') continue
      expect(keys.indexOf(key), `${type}: ${key}`).toBeLessThan(data)
    }
  }
})

test('a spec with very many errors is answered at once', () => {
  const points = Array.from({ length: 40_000 }, () => ({}))
  const x = Array.from({ length: 40_000 }, () => 1)
  const specs = [
    { type: 'scatter', title: 'a', format: 'number', series: [{ name: 'a', points }] },
    { type: 'line', title: 'a', format: 'number', x, series: [{ name: 'a', values: x }] },
  ]
  for (const spec of specs) {
    const start = performance.now()
    const result = validate(spec)
    expect(performance.now() - start).toBeLessThan(5000)
    expect(result.ok || result.errors.length).toBeGreaterThan(39_000)
  }
})

test('names that every object has are no types', () => {
  for (const type of ['__proto__', 'constructor']) {
    expect(validate({ type })).toMatchObject({ ok: false, errors: [{ path: 'type' }] })
  }
})

# Tamiar Charts

Charts from one plain JSON spec, for React, Vue, Svelte, Solid and pages without a framework: easy to write by hand for a dashboard, and by a model for generative UI. Fast with 50,000 points, light and dark, accessible, responsive from 280 px.

```sh
npm install @tamiar/charts
```

In React:

```tsx
import { LineChart } from '@tamiar/charts/react'
import '@tamiar/charts/styles.css'

const x = ['2026-01', '2026-02', '2026-03']
const series = [{ name: 'Revenue', values: [31000, 32500, 34100] }]

export const Revenue = () => (
  <LineChart title="Monthly recurring revenue" format="currency:USD" x={x} series={series} />
)
```

In Vue:

```vue
<script setup lang="ts">
import { LineChart } from '@tamiar/charts/vue'
import '@tamiar/charts/styles.css'

const x = ['2026-01', '2026-02', '2026-03']
const series = [{ name: 'Revenue', values: [31000, 32500, 34100] }]
</script>

<template>
  <LineChart title="Monthly recurring revenue" format="currency:USD" :x="x" :series="series" />
</template>
```

In Svelte:

```svelte
<script>
  import { LineChart } from '@tamiar/charts/svelte'
  import '@tamiar/charts/styles.css'

  const x = ['2026-01', '2026-02', '2026-03']
  const series = [{ name: 'Revenue', values: [31000, 32500, 34100] }]
</script>

<LineChart title="Monthly recurring revenue" format="currency:USD" {x} {series} />
```

In Solid it is written as in React, with the import from `@tamiar/charts/solid`.

Without a framework, the same charts and props are in the root entry:

```ts
import { createChart, LineChart } from '@tamiar/charts'
import '@tamiar/charts/styles.css'

const options = { title: 'Monthly recurring revenue', format: 'currency:USD' } as const
const chart = createChart(LineChart, {
  ...options,
  x: ['2026-01', '2026-02'],
  series: [{ name: 'Revenue', values: [31000, 32500] }],
})
chart.mount(document.querySelector<HTMLElement>('#chart')!)

// Replaces all props
chart.update({
  ...options,
  x: ['2026-01', '2026-02', '2026-03'],
  series: [{ name: 'Revenue', values: [31000, 32500, 34100] }],
})
```

New data needs new arrays, and `destroy()` empties the element. A third argument sets `locale`, `text`, `theme`, `mode` and `actions` (an element at the top right). On a server, `prerender()` gives the HTML, and `mount` takes it over if both have the same `idPrefix` there.

Every type has a component of its own, and `Chart` draws any of them from a spec:

```json
{
  "type": "line",
  "title": "Visits",
  "x": ["Mon", "Tue"],
  "series": [{ "name": "Web", "values": [120, 98] }]
}
```

That is `<Chart {...spec} />`, in Vue `<Chart v-bind="spec" />`, and without a framework `createChart(Chart, spec)`.

## React

`@tamiar/charts/react` needs React 18 or later, with `react-dom`:

```tsx
import { ChartProvider, LineChart, type Selection } from '@tamiar/charts/react'
import { useState } from 'react'

export function Revenue({ mode }: { mode: 'light' | 'dark' }) {
  const [rows, setRows] = useState([
    { month: '2026-01', revenue: 31000 },
    { month: '2026-02', revenue: 32500 },
  ])
  const addMarch = () => setRows([...rows, { month: '2026-03', revenue: 34100 }])
  const open = ({ x }: Selection) => console.log(x)
  return (
    <ChartProvider mode={mode} locale="de-DE">
      <LineChart
        title="Revenue"
        xLabel="Month"
        x={rows.map(({ month }) => month)}
        series={[{ name: 'Revenue', values: rows.map(({ revenue }) => revenue) }]}
        onSelect={open}
        actions={<button onClick={addMarch}>Add March</button>}
      />
    </ChartProvider>
  )
}
```

- Data has to be replaced by new arrays, not changed in place. New arrays with the same data draw nothing again, so there is no need for `useMemo`.
- `className` is on the chart itself. Anything else that is no prop is left out, because a model may write any key into a spec. For an `id`, a `style` or `onClick`, put an element of your own around the chart.
- React 18 itself takes `ref` out of `{...spec}` and throws if it is a text, so a spec from a model has to pass `validate` there first.
- Server rendering and hydration need nothing special. In the App Router of Next.js, a file that uses a chart starts with `'use client'`; import `@tamiar/charts/styles.css` in `layout.tsx`. Several roots on one page each need their own `identifierPrefix`.

## Vue

`@tamiar/charts/vue` needs Vue 3.5 or later, and has the same components and props as React. In place of `onSelect` and `actions` there are an event and a slot:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ChartProvider, LineChart, type Selection } from '@tamiar/charts/vue'

const mode = ref<'light' | 'dark'>('dark')
const rows = ref([
  { month: '2026-01', revenue: 31000 },
  { month: '2026-02', revenue: 32500 },
])
const open = ({ x }: Selection) => console.log(x)
</script>

<template>
  <ChartProvider :mode="mode" locale="de-DE">
    <LineChart
      title="Revenue"
      x-label="Month"
      :x="rows.map(({ month }) => month)"
      :series="[{ name: 'Revenue', values: rows.map(({ revenue }) => revenue) }]"
      @select="open"
    >
      <template #actions>
        <button @click="rows.push({ month: '2026-03', revenue: 34100 })">Add March</button>
      </template>
    </LineChart>
  </ChartProvider>
</template>
```

- Reactive data can be changed in place, as here, and so can the `theme` and `text` of a provider. Data that is not reactive, also inside of a `shallowRef`, has to be replaced by new arrays.
- Reactive data is copied with every change of its chart, which takes about 75 ms for 50,000 points. Use a `shallowRef` for so many.
- `class` is on the chart itself, also for scoped styles, and listeners such as `@click` work. As in React, anything else that is no prop is left out, because a model may write any key into a spec; only on a server does a `style` with `display: none` still hide the chart, as `v-show` cannot be told from it there. For an `id`, a `style` or a `<Transition>` that fades, put an element of your own around the chart.
- Vue itself takes `ref` out of `v-bind` and may put the chart in place of your variable of that name. So write `<Chart v-bind="spec" :ref="undefined" />` for a spec from a model that has not passed `validate`.
- Several apps on one page, e.g. islands, each need their own `app.config.idPrefix`. Otherwise their charts share IDs, and screen readers may read the title of another chart.
- `<KeepAlive>`, `<Suspense>` and a server need nothing special. For Nuxt, add `@tamiar/charts/styles.css` to `css` in `nuxt.config.ts`.
- `vue-tsc` checks props, `@select` and slots. Turn on `strictTemplates` in `vueCompilerOptions` to check as much as TypeScript does in React: props and events that a type does not have, and the `@select` of `Chart`.

## Svelte

`@tamiar/charts/svelte` needs Svelte 5.29 or later, and has the same components and props as React. `onSelect` is `onselect`, and `actions` is a snippet:

```svelte
<script lang="ts">
  import { ChartProvider, LineChart, type Selection } from '@tamiar/charts/svelte'

  let mode = $state<'light' | 'dark'>('dark')
  const rows = $state([
    { month: '2026-01', revenue: 31000 },
    { month: '2026-02', revenue: 32500 },
  ])
  const open = ({ x }: Selection) => console.log(x)
</script>

<ChartProvider {mode} locale="de-DE">
  <LineChart
    title="Revenue"
    xLabel="Month"
    x={rows.map(({ month }) => month)}
    series={[{ name: 'Revenue', values: rows.map(({ revenue }) => revenue) }]}
    onselect={open}
  >
    {#snippet actions()}
      <button onclick={() => rows.push({ month: '2026-03', revenue: 34100 })}>Add March</button>
    {/snippet}
  </LineChart>
</ChartProvider>
```

- `$state` can be changed in place, as here, and so can the `theme` and `text` of a provider. Data in a `$state.raw` has to be replaced. Give plain objects and arrays, not instances of a class.
- Data is copied with every change of its chart. For 50,000 points that takes about 65 ms with `$state`, and 25 ms with `$state.raw`.
- `class` is on the chart itself, and can be a list or an object too. Anything else that is no prop is left out, because a model may write any key into a spec: `<Chart {...spec} />` is safe with every spec. For an `id`, a `style`, `onclick` or a `transition:`, put an element of your own around the chart.
- SvelteKit and other servers need nothing special; import `@tamiar/charts/styles.css` in `+layout.svelte`. Several apps on one page, e.g. islands, each need their own `idPrefix` in `render`.
- `svelte-check` checks props, `onselect` and snippets.

## Solid

`@tamiar/charts/solid` needs Solid 2, and has the same components and props as React:

```tsx
import { ChartProvider, LineChart, type Selection } from '@tamiar/charts/solid'
import { createStore } from 'solid-js'

export function Revenue(props: { mode: 'light' | 'dark' }) {
  const [rows, setRows] = createStore([
    { month: '2026-01', revenue: 31000 },
    { month: '2026-02', revenue: 32500 },
  ])
  const addMarch = () => setRows((rows) => void rows.push({ month: '2026-03', revenue: 34100 }))
  const open = ({ x }: Selection) => console.log(x)
  return (
    <ChartProvider mode={props.mode} locale="de-DE">
      <LineChart
        title="Revenue"
        xLabel="Month"
        x={rows.map(({ month }) => month)}
        series={[{ name: 'Revenue', values: rows.map(({ revenue }) => revenue) }]}
        onSelect={open}
        actions={<button onClick={addMarch}>Add March</button>}
      />
    </ChartProvider>
  )
}
```

- Stores can be changed in place, as here, and so can the `theme` and `text` of a provider. Data in a signal has to be replaced by new arrays.
- With 50,000 points, a change takes about 35 ms if they are in a store, and 25 ms if they are in a signal.
- While data is on its way, the `<Loading>` around the chart shows its fallback.
- `class` is on the chart itself, and can be a list or an object too. Anything else that is no prop is left out, because a model may write any key into a spec: `<Chart {...spec} />` is safe with every spec. For an `id`, a `style` or `onClick`, put an element of your own around the chart.
- Server rendering, also streamed, and hydration need nothing special with `@solidjs/vite-plugin`; SolidStart does not support Solid 2 yet. Several apps on one page, e.g. islands, each need their own `renderId`.

## Types

The component of a type has its name: `retention-curve` is `RetentionCurveChart`.

| `type`                                 | Data                                                                                                                             | Options of its own              |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `line`                                 | `x`, `series: {name, values, previous?}[]`                                                                                       | `cumulative`                    |
| `area`                                 | same                                                                                                                             | `stacked`                       |
| `bar`                                  | same                                                                                                                             | `stacked`, `horizontal`         |
| `slope`                                | same, with exactly two `x`                                                                                                       |                                 |
| `lifecycle-bar`                        | same; the names are `new`, `returning`, `resurrecting` and `dormant`                                                             |                                 |
| `retention-heatmap`, `retention-curve` | `x` periods after the start, `series: {name, size, values, incomplete?}[]`                                                       | `interval`                      |
| `scatter`                              | `series: {name, points: {x, y, size?, label?}[]}[]`                                                                              | `sizeFormat`, `sizeLabel`       |
| `kpi`                                  | `value`, `previous?`, `trend?` with its `x?`                                                                                     |                                 |
| `pie`, `donut`, `proportion-bar`       | `parts: {label, value, other?}[]`                                                                                                | `total`                         |
| `map`                                  | `countries: {code, value}[]` with ISO 3166-1 alpha-2 codes, `unmapped?: {label, value}[]`                                        |                                 |
| `funnel`                               | `steps: {label, value}[]`                                                                                                        | `direction`                     |
| `heatmap`                              | `x`, `y`, `values` with a row per `y`                                                                                            |                                 |
| `boxplot`                              | `boxes: {label, min, q1, median, q3, max, mean?, count?, outliers?}[]`                                                           |                                 |
| `histogram`                            | `bins: {from, to, count}[]`                                                                                                      |                                 |
| `sankey`                               | `nodes: {id, label?, value?, stopped?, other?}[]`, `links: {source, target, value}[]`                                            |                                 |
| `funnel-flow`                          | same, with `step?` on nodes                                                                                                      |                                 |
| `metric-tree`, `tree`, `network`       | `nodes: {id, label?, sublabel?, value?, previous?, format?, status?, description?}[]`, `links: {source, target, kind, label?}[]` | `direction`, not of a `network` |
| `table`                                | `columns: {label, format?}[]`, `rows` of cells                                                                                   |                                 |

`x` holds categories, numbers or ISO dates (`2026-01`, `2026-01-31`, `2026-01-31T10:00Z`). Line and area charts place dates and numbers at their true distance. Dates are shown as written, without converting time zones. Years are numbers; in a column of a table they need the format `year`, or 1998 reads 1,998.

- People, not shares: funnels, funnel flows and retention take counts and compute the conversion.
- `total` is the whole if the parts are not all of it. If something can be in several parts, they make no whole: use a `bar`.
- `other` marks what collects the rest; it is gray. `stopped` is how many people went nowhere from a node.
- `incomplete` on a cohort counts its own last periods. Leave out those that have not begun.
- `links` go from cause to effect: in a tree from a child to its parent, with the `kind` `component` or `driver`. `status` is `good`, `warning` or `bad`.
- `metric-tree` has the components and drivers of the one metric on top, and a metric can have several targets, but not in a circle. `tree` is a hierarchy with one parent each, e.g. sales by region and city, and `network` is for metrics that act on each other or have nothing on top. `sublabel` says what exactly a metric counts, e.g. `Last 30 days`.

## Options

Only the data is required. A prop means the same in every type that has it.

| Prop                               | Meaning                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `title`, `description`, `footnote` | Text around the chart                                                                                              |
| `height`                           | Total height in pixels, 80 to 4000; any other gives the default: 320, or what the data needs. Long texts add to it |
| `format`                           | `number`, `compact`, `percent` (0.25 is 25%), `duration` (seconds), `currency:USD`                                 |
| `xFormat`                          | The same for numbers in `x`, and `year` (1998), `date` (milliseconds since 1970)                                   |
| `xLabel`, `yLabel`                 | Names of the axes                                                                                                  |
| `legend`                           | Shown by default where the chart needs it                                                                          |
| `colors`                           | By name of a series or part: a color of the theme, 1 to 8, or a hex color                                          |
| `references`                       | Lines: `{label, value}` or `{label, x}`                                                                            |
| `direction`                        | Where a chart leads: `right` (default of a funnel) or `down` (default of trees)                                    |
| `previous`, `compareLabel`         | Values of the period to compare with, and its name                                                                 |
| `incomplete`                       | How many periods at the end have not ended yet; drawn dashed                                                       |
| `interval`                         | Length of a period: `day`, `week` or `month`                                                                       |

Only in code, not part of the spec: `loading`, `error`, `locale`, `className`, `theme` and `mode` (see Theme and language), and `onSelect` (not for KPIs and tables), which gets the data that was selected. React and Solid have `actions` too, elements at the top right; in Vue they are a slot, in Svelte a snippet.

## What it draws

- `null` is a gap, never 0. Totals that leave out missing values say so.
- Bars, areas, slopes and running totals start at 0. A line whose values are close together far from 0 does not; its axis is then torn and a note says where it starts.
- Missing dates leave a space between bars, boxes, and the columns and rows of a heatmap whose dates ascend.
- With more points than pixels, the lowest and highest value of every pixel column are drawn. Tooltip and table have every value.
- Lines are straight between points. After the eighth, series are gray.
- What cannot be drawn truthfully, e.g. a negative part of a stacked area, is an error with the reason.
- No line runs through a text: names of reference lines stand beside the plot or under the chart, and values on bars move past the lines.
- Shades start at 0, or the legend says where. If some values are negative, 0 is gray. Countries without data are outlines. Bins of different width are as high as their count per width.
- Nothing gets lost: a node of a `sankey` or `funnel-flow` cannot have fewer than its links bring or take. A step counts who did all steps before, as in a funnel.
- Points without a `size` among others that have one are hollow.
- Countries that are too small to see are points. What is not on the map, or `unmapped`, is listed under it.
- In a metric tree, a card is as wide as all below it, so most links go straight down; one over several layers passes beside the cards. A metric at the pointer shows all its ways to the top, and its parts. Numbers are short but never cut off; the tooltip and table have them in full, and long names. They also have the label of a link that finds no room.
- Links between metrics go straight and turn in arcs; those of a `sankey` or `funnel-flow` are curves as wide as their value.
- Graphs and funnels that are wider than the chart scroll. With many children, long labels or little width, turn trees to the `right` and a funnel `down`.

## Loading and streaming

With `loading`, a chart without data is a placeholder as high as its type is at least, and missing parts are not errors yet; what is wrong already is. Funnels that go down, heatmaps, retention heatmaps, funnel flows, trees, networks and tables grow with their data unless they have a `height`. What is given is drawn as it is, so a dashboard can keep its data on the page while it loads new data. A KPI is as high as its content: give it a `height` to keep room for a trend. `error` shows a message in place of the chart.

A server sends the title, legend and a summary, and a table for pages without scripts. The browser adds the plot and the `actions`.

While a model still writes a spec, its last value may be cut off, e.g. 12 of 1200. `trimPartialSpec` leaves that end out:

```tsx
import { trimPartialSpec } from '@tamiar/charts'
import { LineChart } from '@tamiar/charts/react'

const partial = parsePartialJson(text) // any parser that closes what is still open

<LineChart {...trimPartialSpec(partial)} height={320} loading />
```

Once all of the text is there, pass the spec itself without `loading`. Until then nodes wait for their links, and there are no shares of a sum that still grows.

## Specs from a model

```ts
import { chartGuide, jsonSchema, validate } from '@tamiar/charts/schema'

chartGuide(['line', 'bar']) // when to use which type, for the prompt; without types, all of them
jsonSchema('line') // for a tool definition; without a type, all of them
const result = validate(input)
if (result.ok) render(result.spec)
else retry(result.errors)
// [{ path: 'series[0].values[1]', message: 'series[0].values[1] is "2"', fix: 'Write the number without quotes: 2.' }]
```

A chart checks its props too, so bad input shows an error instead of throwing.

## OpenUI

`@tamiar/charts/openui` makes every type a component for [OpenUI Lang](https://www.openui.com/docs/openui-lang/overview), from the same schemas. It needs React and `@openuidev/react-lang`.

```tsx
import { createLibrary } from '@openuidev/react-lang'
import { ChartRenderer, defineCharts } from '@tamiar/charts/openui'

const charts = defineCharts(['line', 'bar', 'kpi', 'table']) // without types, all of them
const library = createLibrary({
  root: 'Stack',
  components: [Stack, ...charts.components], // children: z.array(z.union(charts.components.map(({ ref }) => ref)))
  componentGroups: [charts.componentGroup],
})
library.prompt() // or library.toSpec() for a server

<ChartRenderer library={library} response={text} isStreaming={isStreaming} onError={sendToModel} />
```

A model then writes short calls: title, format, data, and one object with options.

```
root = Stack([revenue])
revenue = LineChart("Revenue", "currency:USD", months, [pro], {incomplete: 1})
months = ["2026-01", "2026-02", "2026-03"]
pro = {name: "Pro", values: [31000, 32500, 12400]}
```

- All types add about 3,300 tokens to the prompt, the four above 900.
- `ChartRenderer` is the `Renderer` of OpenUI with the same props. Its `onParseResult` gives a key in place of what a chart draws, and null for data that only charts use. In a plain `Renderer`, a chart is an error that says to use `ChartRenderer`.
- Charts take finished data: texts, numbers, `true`, `false`, `null`, lists, objects, and names of statements with such data. They draw exactly what is written. Names that repeat more than a million characters of data are an error. The rest of a program can compute, query and use `$variables` as OpenUI does.
- Anything else in a chart is one error, which says how to write it: `@Sum(plans)`, `4500 - 30`, `sales.rows`, a `Query` or `$variable`, and what can be read in two ways: `48,200`, `48k`, `12%`, `–5`, `2026-01` without quotes.
- While text arrives, a value is drawn once its comma, bracket or statement has ended, and a chart is finished as soon as its data is.
- Once the whole text is there, `onError` also gets what is wrong with charts, each with a `hint` that a model can act on.

For a chart of data that is queried or computed, write a component of your own around a chart:

```tsx
const OrdersChart = defineComponent({
  name: 'OrdersChart',
  description: 'Orders per day, from the tool orders',
  props: z.object({ rows: z.array(z.object({ day: z.string(), count: z.number() })) }),
  component: ({ props: { rows } }) => (
    <LineChart
      title="Orders"
      x={rows.map(({ day }) => day)}
      series={[{ name: 'Orders', values: rows.map(({ count }) => count) }]}
    />
  ),
})
```

```
orders = Query("orders", {}, {rows: []})
chart = OrdersChart(orders.rows)
```

## Theme and language

Without a theme, charts blend into the page: no background, the text color of the page, and lighter shades of it for axes and grid. `theme` sets colors, in hex, and `mode` whether the light or the dark ones are used. Both are props of every chart and of the `ChartProvider`, and in the third argument of `createChart`.

```tsx
import { ChartProvider, LineChart, type Theme } from '@tamiar/charts/react' // or /vue, /svelte, /solid
import { npg } from '@tamiar/charts/themes'

const brand: Theme = { ...npg, color1: { light: '#be123c', dark: '#fb7185' } }

<ChartProvider theme={brand} mode="dark" locale="de-DE" text={{ empty: 'Keine Daten' }}>
  <LineChart {...spec} />
  <LineChart {...spec} theme={{ color1: '#e11d48' }} mode="light" />
</ChartProvider>
```

What a chart does not set comes from the providers around it, the inner one first, color by color.

| Token                    | Colors                                                                            | Default                       |
| ------------------------ | --------------------------------------------------------------------------------- | ----------------------------- |
| `color1` to `color8`     | Series, 1 to 8 in the `colors` of a spec                                          | `primer`                      |
| `colorOther`             | More series, and 0 among negative values                                          | `primer`                      |
| `background`             | The whole chart                                                                   | None                          |
| `foreground`             | Title, values, reference lines                                                    | Text color of the page        |
| `muted`                  | Description, axes, legend, focus                                                  | 65% of the text color         |
| `border`                 | Grid, lines between rows, edge of the tooltip                                     | 14% of the text color         |
| `surface`                | Under what lies over the page: tooltip, cards, head of a table, outline of labels | `background`, then the system |
| `good`, `warning`, `bad` | Status                                                                            | Green, yellow, red            |

- `@tamiar/charts/themes` has presets with the colors of [ggsci](https://nanx.me/ggsci/). Journals: `npg`, `aaas`, `nejm`, `lancet`, `jama`, `bmj`, `jco`, `frontiers`. Science: `ucscgb`, `igv`, `igvAlternating`, `locuszoom`, `cosmic`, `cosmicDark`, `cosmicSignature`, `uchicago`, `uchicagoLight`, `uchicagoDark`. Software: `primer`, `d3`, `d3Category20b`, `d3Category20c`, `observable`, `atlassian`, `flatui`, `flatuiFlattastic`, `flatuiAussie`. Films and series: `simpsons`, `futurama`, `rickandmorty`, `startrek`, `tron`.
- A preset only sets the colors of series: the first 8 of its palette. `igvAlternating`, `cosmicSignature`, `jama`, `locuszoom`, `startrek` and `tron` have fewer, and the default fills up the rest. All are 3:1 against `#ffffff` or `#18181b`, for which some are darker or lighter than in ggsci; on another background, check them.
- In most presets, some colors look alike to readers with a color vision deficiency, also in `primer`. A heatmap with negative values has shades of `color1` and `color2`, which are close in some, e.g. `flatui`.
- With a `background` or `surface`, set `foreground` too, so that the text on it can be read.
- Without a `mode`, charts follow the `color-scheme` of the page, already before scripts run. A page that only has a class or attribute for its dark mode should set `color-scheme: dark` there, or give the `mode`. `system` follows the operating system.
- `mode` does not change the text color that comes from the page. For a light chart on a dark page, put it in an element with a light background and dark text, or set `background` and `foreground`.
- Charts on the page follow every change. The browser has to know `light-dark()`: Chrome 123, Firefox 120, Safari 17.5 or later.

## License

MIT. The borders of the map and the colors of the presets: [THIRD-PARTY.md](THIRD-PARTY.md).

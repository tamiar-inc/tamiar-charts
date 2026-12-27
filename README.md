# Tamiar Charts

Charts for React from one plain JSON spec: easy to write by hand for a dashboard, and by a model for generative UI. Fast with 50,000 points, light and dark, accessible, responsive from 280 px.

```sh
npm install @tamiar/charts
```

```tsx
import { Chart, LineChart } from '@tamiar/charts'
import '@tamiar/charts/styles.css'

<LineChart
  title="Monthly recurring revenue"
  format="currency:USD"
  x={['2026-01', '2026-02', '2026-03']}
  series={[{ name: 'Revenue', values: [31000, 32500, 34100] }]}
/>

// The same chart from a spec
<Chart type="line" title="Monthly recurring revenue" x={x} series={series} />
```

## Types

The component of a type has its name: `retention-curve` is `RetentionCurveChart`.

| `type`                         | Data                                                                                                                  | Options of its own        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `line`                         | `x`, `series: {name, values, previous?}[]`                                                                            | `cumulative`              |
| `area`                         | same                                                                                                                  | `stacked`                 |
| `bar`                          | same                                                                                                                  | `stacked`, `horizontal`   |
| `slope`                        | same, with exactly two `x`                                                                                            |                           |
| `lifecycle`                    | same; the names are `new`, `returning`, `resurrecting` and `dormant`                                                  |                           |
| `stickiness`                   | same; `x` counts active periods from 1                                                                                | `interval`                |
| `retention`, `retention-curve` | `x` periods after the start, `series: {name, size, values, incomplete?}[]`                                            | `interval`                |
| `scatter`                      | `series: {name, points: {x, y, size?, label?}[]}[]`                                                                   | `sizeFormat`, `sizeLabel` |
| `number`                       | `value`, `previous?`, `trend?` with its `x?`                                                                          |                           |
| `pie`, `donut`, `proportion`   | `parts: {label, value, other?}[]`                                                                                     | `total`, `additive`       |
| `map`                          | same; `label` is an ISO 3166-1 alpha-2 code                                                                           |                           |
| `funnel`                       | `steps: {label, value}[]`                                                                                             |                           |
| `heatmap`                      | `x`, `y`, `values` with a row per `y`                                                                                 |                           |
| `box`                          | `boxes: {label, min, q1, median, q3, max, mean?, count?, outliers?}[]`                                                |                           |
| `histogram`                    | `bins: {from, to, count}[]`                                                                                           |                           |
| `path`                         | `nodes: {id, label?, value?, stopped?, other?}[]`, `links: {source, target, value}[]`                                 |                           |
| `journey`                      | same, with `step?` on nodes                                                                                           |                           |
| `tree`, `graph`                | `nodes: {id, label?, value?, previous?, format?, status?, description?}[]`, `links: {source, target, kind, label?}[]` |                           |
| `table`                        | `columns: {label, format?}[]`, `rows` of cells                                                                        |                           |

`x` holds categories, numbers or ISO dates (`2026-01`, `2026-01-31`, `2026-01-31T10:00Z`). Line and area charts place dates and numbers at their true distance. Dates are shown as written, without converting time zones.

- People, not shares: funnels, retention, paths and journeys take counts and compute the conversion.
- `total` is the whole if the parts are not all of it. `additive: false` says that something can be in several parts; they are then drawn side by side instead of as one whole.
- `other` marks what collects the rest; it is gray. `stopped` is how many people went nowhere from a node.
- `incomplete` on a cohort counts its own last periods. Leave out those that have not begun.
- `links` go from cause to effect: in a tree from a child to its parent, with the `kind` `component` or `driver`. `status` is `good`, `warning` or `bad`.

## Options

Only the data is required. A prop means the same in every type that has it.

| Prop                               | Meaning                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| `title`, `description`, `footnote` | Text around the chart                                                              |
| `height`                           | Total height in pixels; default: 320, or what the data needs. Long texts add to it |
| `format`                           | `number`, `compact`, `percent` (0.25 is 25%), `duration` (seconds), `currency:USD` |
| `xFormat`                          | The same for numbers in `x`, and `date` for milliseconds                           |
| `xLabel`, `yLabel`                 | Names of the axes                                                                  |
| `legend`                           | Shown by default when there is more than one key, or no title                      |
| `colors`                           | By name of a series or part: a palette color 1 to 8, a hex color, or `var(--name)` |
| `references`                       | Lines: `{label, value}` or `{label, x}`                                            |
| `previous`, `compareLabel`         | Values of the period to compare with, and its name                                 |
| `incomplete`                       | How many of the last `x` have not ended yet; drawn dashed                          |
| `interval`                         | Length of a period: `day`, `week` or `month`                                       |

Only for React, not part of the spec: `loading`, `error`, `locale`, `actions`, `className`, and `onSelect` (not for numbers and tables), which gets the data that was selected.

## What it draws

- `null` is a gap, never 0. Totals that leave out missing values say so.
- Bars, areas, slopes and running totals start at 0. A line whose values are close together far from 0 does not; its axis is then torn and a note says where it starts.
- Missing dates leave a space between bars, boxes, and the columns and rows of a heatmap whose dates ascend.
- With more points than pixels, the lowest and highest value of every pixel column are drawn. Tooltip and table have every value.
- Lines are straight between points. After the eighth, series are gray.
- What cannot be drawn truthfully, e.g. a negative part of a stacked area, is an error with the reason.
- No line runs through a text: names of reference lines stand beside the plot or under the chart, and values on bars move past the lines.
- Shades start at 0, or the legend says where. If some values are negative, 0 is gray. Countries without data are outlines. Bins of different width are as high as their count per width.
- People do not get lost: a node of a path or journey cannot have fewer than its links bring or take. A step of a journey counts who did all steps before, as in a funnel.
- Points without a `size` among others that have one are hollow.
- Countries that are too small to see are points. What is not on the map is listed under it.
- Graphs that are wider than the chart scroll.

## Loading and streaming

With `loading`, a chart without data is a placeholder as high as its type is at least, and missing parts are not errors yet; what is wrong already is. Funnels, heatmaps, retention, journeys, trees, graphs and tables grow with their data unless they have a `height`. What is given is drawn as it is, so a dashboard can keep its data on the page while it loads new data. A number is as high as its content: give it a `height` to keep room for a trend. `error` shows a message in place of the chart.

A server sends the title, legend and a summary, and a table for pages without scripts. The browser adds the plot.

While a model still writes a spec, its last value may be cut off, e.g. 12 of 1200. `trimPartialSpec` leaves that end out:

```tsx
import { trimPartialSpec } from '@tamiar/charts'

const partial = parsePartialJson(text) // any parser that closes what is still open

<LineChart {...trimPartialSpec(partial)} height={320} loading />
```

Once all of the text is there, pass the spec itself without `loading`. Until then nodes wait for their links, and there are no shares of a sum that still grows.

## Specs from a model

```ts
import { jsonSchema, validate } from '@tamiar/charts/schema'

jsonSchema('line') // for a tool definition; without an argument, every type
const result = validate(input)
if (result.ok) render(result.spec)
else retry(result.errors)
// [{ path: 'series[0].values[1]', message: 'series[0].values[1] is "2"', fix: 'Write the number without quotes: 2.' }]
```

A chart checks its props too, so bad input shows an error instead of throwing.

## Theme and language

Colors come from the shadcn tokens `--foreground`, `--muted-foreground`, `--border`, `--card`, `--popover` and `--ring` if they exist. These variables win over them: `--tc-foreground`, `--tc-muted`, `--tc-border`, `--tc-background`, `--tc-popover`, `--tc-popover-foreground`, `--tc-ring`, and for the series `--tc-color-1` to `--tc-color-8` and `--tc-color-other`, and for the status `--tc-good`, `--tc-warning` and `--tc-bad`. `--chart-*` is not used, because hosts often define grays there. Dark mode follows `color-scheme`, `.dark` or `data-theme="dark"`. Charts on the page follow every change.

```tsx
<ChartProvider locale="de-DE" text={{ empty: 'Keine Daten' }}>
  <App />
</ChartProvider>
```

## How it works

A chart type is a `Kind` ([`plotted-chart.tsx`](src/charts/plotted-chart.tsx)): it reads the props into a model, and lays the model out at a size, e.g. [`funnel-chart.tsx`](src/charts/funnel-chart.tsx). States, legend, tooltip, table and keyboard are the same for all. The layout has marks: lines, areas, boxes and paths in pixels, as plain data ([`marks.ts`](src/core/marks.ts)). [`paint.ts`](src/core/paint.ts) is the only code that draws them on a `<canvas>`. Texts, tooltip and highlights are React elements over it ([`plot.tsx`](src/parts/plot.tsx)), and pointer, touch and keyboard find values in the data ([`geometry.ts`](src/core/geometry.ts)).

## Development

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev          # gallery on localhost:5199, ?large for 50,000 points
bun run check        # tsc
bun run lint         # oxlint
bun run fmt          # oxfmt
bun run test         # vitest
bun run e2e          # playwright, needs `bunx playwright install chromium-headless-shell`
bun run screenshots  # gallery as images, while dev runs
bun run build        # tsdown, then publint and attw
bun run size         # gzip size per import, after build
bun run world        # borders of the map, from Natural Earth
```

## License

MIT. The borders of the map: [THIRD-PARTY.md](THIRD-PARTY.md).

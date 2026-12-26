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

| `type`   | Component     | Data                                         | Options of its own      |
| -------- | ------------- | -------------------------------------------- | ----------------------- |
| `line`   | `LineChart`   | `x`, `series: {name, values, previous?}[]`   | `cumulative`            |
| `area`   | `AreaChart`   | same                                         | `stacked`               |
| `bar`    | `BarChart`    | same                                         | `stacked`, `horizontal` |
| `slope`  | `SlopeChart`  | same, with exactly two `x`                   |                         |
| `number` | `NumberChart` | `value`, `previous?`, `trend?` with its `x?` |                         |

`x` holds categories, numbers or ISO dates (`2026-01`, `2026-01-31`, `2026-01-31T10:00Z`). Line and area charts place dates and numbers at their true distance. Dates are shown as written, without converting time zones.

## Options

Only the data is required. A prop means the same in every type that has it.

| Prop                               | Meaning                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| `title`, `description`, `footnote` | Text around the chart                                                              |
| `height`                           | Total height in pixels, 320 by default; long texts can make it taller              |
| `format`                           | `number`, `compact`, `percent` (0.25 is 25%), `duration` (seconds), `currency:USD` |
| `xFormat`                          | The same for numbers in `x`, and `date` for milliseconds                           |
| `xLabel`, `yLabel`                 | Names of the axes                                                                  |
| `legend`                           | Shown by default when there is more than one key, or no title                      |
| `colors`                           | By series name: a palette color 1 to 8, a hex color, or `var(--name)`              |
| `references`                       | Lines: `{label, value}` or `{label, x}`                                            |
| `previous`, `compareLabel`         | Values of the period to compare with, and its name                                 |
| `incomplete`                       | How many of the last `x` have not ended yet; drawn dashed                          |

Only for React, not part of the spec: `loading`, `error`, `locale`, `actions`, `className`, and `onSelect` (not for numbers).

## What it draws

- `null` is a gap, never 0. Totals that leave out missing values say so.
- Bars, areas, slopes and running totals start at 0. A line whose values are close together far from 0 does not; its axis is then torn and a note says where it starts.
- Missing dates leave a space between bars.
- With more points than pixels, the lowest and highest value of every pixel column are drawn. Tooltip and table have every value.
- Lines are straight between points. After the eighth, series are gray.
- What cannot be drawn truthfully, e.g. a negative part of a stacked area, is an error with the reason.

## Loading and streaming

With `loading`, a chart without data is a placeholder of the final height, and missing parts are not errors yet; what is wrong already is. What is given is drawn as it is, so a dashboard can keep its data on the page while it loads new data. A number is as high as its content: give it a `height` to keep room for a trend. `error` shows a message in place of the chart.

A server sends the title, legend and a summary, and a table for pages without scripts. The browser adds the plot.

While a model still writes a spec, its last value may be cut off, e.g. 12 of 1200. `trimPartialSpec` leaves that end out:

```tsx
import { trimPartialSpec } from '@tamiar/charts'

const partial = parsePartialJson(text) // any parser that closes what is still open

<LineChart {...trimPartialSpec(partial)} height={320} loading />
```

Once all of the text is there, pass the spec itself without `loading`.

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

Colors come from the shadcn tokens `--foreground`, `--muted-foreground`, `--border`, `--card`, `--popover` and `--ring` if they exist. These variables win over them: `--tc-foreground`, `--tc-muted`, `--tc-border`, `--tc-background`, `--tc-popover`, `--tc-popover-foreground`, `--tc-ring`, and for the series `--tc-color-1` to `--tc-color-8` and `--tc-color-other`. `--chart-*` is not used, because hosts often define grays there. Dark mode follows `color-scheme`, `.dark` or `data-theme="dark"`. Charts on the page follow every change.

```tsx
<ChartProvider locale="de-DE" text={{ empty: 'Keine Daten' }}>
  <App />
</ChartProvider>
```

## How it works

A chart type turns data into marks: lines, areas, boxes and paths in pixels, as plain data ([`marks.ts`](src/core/marks.ts), e.g. [`bar-marks.ts`](src/charts/bar-marks.ts)). [`paint.ts`](src/core/paint.ts) is the only code that draws them on a `<canvas>`. Texts, tooltip and highlights are React elements over it ([`plot.tsx`](src/parts/plot.tsx)), and pointer, touch and keyboard find values in the data ([`geometry.ts`](src/core/geometry.ts)).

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
```

## License

MIT

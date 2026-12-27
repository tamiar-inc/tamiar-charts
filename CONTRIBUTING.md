# Contributing

## How it works

A chart type is a `Kind` ([`plotted-chart.tsx`](src/charts/plotted-chart.tsx)): it reads the props into a model, and lays the model out at a size, e.g. [`funnel-chart.tsx`](src/charts/funnel-chart.tsx). States, legend, tooltip, table and keyboard are the same for all. The layout has marks: lines, areas, boxes and paths in pixels, as plain data ([`marks.ts`](src/core/marks.ts)). [`paint.ts`](src/core/paint.ts) is the only code that draws them on a `<canvas>`. Texts, tooltip and highlights are React elements over it ([`plot.tsx`](src/parts/plot.tsx)), and pointer, touch and keyboard find values in the data ([`geometry.ts`](src/core/geometry.ts)).

Props are defined once, in [`specs.ts`](src/schema/specs.ts), with the descriptions that models read. The OpenUI components, their order of arguments and the prompt are derived from it ([`arrange.ts`](src/openui/arrange.ts), [`notes.ts`](src/openui/notes.ts)). [`chart-reader.ts`](src/openui/chart-reader.ts) reads the finished data of a chart by a small grammar and knows what has not ended yet; it needs no zod. [`program.ts`](src/openui/program.ts) finds the charts in a program, and gives OpenUI the program with a key in place of what each chart draws, and without data that only charts use. [`program.random.test.tsx`](test/program.random.test.tsx) checks this at every point of random programs, and against the parser of OpenUI; `PROGRAMS=5000 bun run test program.random` takes more of them.

## Development

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev          # gallery on localhost:5199, ?play to stream JSON and OpenUI Lang next to their charts, ?large for 50,000 points, /openui/ for OpenUI Lang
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

# Contributing

## How it works

A chart type is a `Kind` ([`plotted-chart.ts`](src/charts/plotted-chart.ts)): it reads the props into a model, and lays the model out at a size, e.g. [`funnel-chart.ts`](src/charts/funnel-chart.ts). States, legend, tooltip, table and keyboard are the same for all. The layout has marks: lines, areas, boxes and paths in pixels, as plain data ([`marks.ts`](src/core/marks.ts)). [`paint.ts`](src/core/paint.ts) is the only code that draws them on a `<canvas>`. A large plot has [several](src/view/canvas.ts), each painted when it comes near. Texts, tooltip and highlights are elements over it ([`plot.ts`](src/view/plot.ts)), and pointer, touch and keyboard find values in the data ([`geometry.ts`](src/core/geometry.ts)).

The core knows no framework, which the linter and the build check. A view describes its elements as plain data ([`element.ts`](src/view/element.ts)), which become HTML on a server or change the page ([`patch.ts`](src/view/patch.ts)). State is in the closure that creates the view, and `host.refresh()` draws again. [`create-chart.ts`](src/create-chart.ts) runs one chart, and the wrapper of a framework ([React](src/react/component.tsx), [Vue](src/vue/component.ts), [Svelte](src/svelte/chart-view.svelte), [Solid](src/solid/component.ts)) only gives it props and a place for `actions`, and pauses it where the framework hides it. What more than one wrapper needs belongs in the core. All of them pass one contract, [`frameworks.test.ts`](test/frameworks.test.ts): another framework needs a file in [`test/frameworks`](test/frameworks), and a gallery in [`demo`](demo) that is compared with that of React pixel by pixel. A gallery only draws the charts of [`page.ts`](demo/page.ts); menu and settings are the same for all ([`shell.ts`](demo/shell.ts)).

The Vue wrapper lists all props ([`props.ts`](src/vue/props.ts)), because Vue has to know which are booleans, and copies what is reactive ([`snapshot.ts`](src/vue/snapshot.ts)), because the core takes the same array for the same data.

Svelte cannot tell what is reactive, so its wrapper copies all data ([`copy-spec.ts`](src/core/copy-spec.ts)). Its `.svelte` files are published as source, without types ([`svelte-source.ts`](scripts/svelte-source.ts)), because compiled ones only fit one version of Svelte, and either a server or a browser. They import the core only through [`core.ts`](src/svelte/core.ts), which has a file of its own in the package.

The Solid wrapper has no JSX, because its compiler gives other code for a server, for a browser and for hydration. `dynamic` and `Portal` do the same in both builds of Solid, so one file is enough.

[`theme.ts`](src/core/theme.ts) turns `theme` and `mode` into the style of the element around a chart, as CSS variables that are not an interface for hosts; defaults that come from the page are in [`styles.css`](src/styles.css). Charts name colors only by these variables, so another theme is only another style, and [`canvas.ts`](src/view/canvas.ts) paints again when the browser resolves them to other colors. A mark in `CUT_OUT` shows the page behind it. The presets are made by [`scripts/presets.ts`](scripts/presets.ts) and have to pass [`palette.test.ts`](test/palette.test.ts).

Props are defined once, in [`specs.ts`](src/schema/specs.ts), with the descriptions that models read. The OpenUI components, their order of arguments and the prompt are derived from it ([`arrange.ts`](src/openui/arrange.ts), [`notes.ts`](src/openui/notes.ts)). [`chart-reader.ts`](src/openui/chart-reader.ts) reads the finished data of a chart by a small grammar and knows what has not ended yet; it needs no zod. [`program.ts`](src/openui/program.ts) finds the charts in a program, and gives OpenUI the program with a key in place of what each chart draws, and without data that only charts use. [`program.random.test.tsx`](test/program.random.test.tsx) checks this at every point of random programs, and against the parser of OpenUI; `PROGRAMS=5000 bun run test program.random` takes more of them.

## Development

Requires [Bun](https://bun.sh) 1.5 or later, and [prek](https://prek.j178.dev) for the Git hooks.

```sh
bun install
prek install         # hooks of prek.toml: format and lint on commit; types and tests on push, which also need `bun install` in website/
bun run dev          # gallery on localhost:5199, with a menu for types, frameworks, colors, locale and streaming, and TanStack Devtools
bun run check        # tsc, svelte-check, and vue-tsc with TypeScript 6, as it cannot run 7 yet
bun run lint         # oxlint
bun run fmt          # oxfmt
bun run test         # bun test, with the names of files to run only these
bun run e2e          # playwright, needs `bunx playwright install chromium-headless-shell firefox webkit`; also builds apps with the packed package
bun run screenshots  # gallery as images, while dev runs
bun run build        # tsdown, then publint, attw and what each entry imports
bun run size         # gzip size per import, after build
bun run world        # borders of the map, from Natural Earth
bun run presets      # colors of the presets, from ggsci
```

The site of the docs is in [`website/`](website/README.md). It includes sections of the README by their heading. [`readme.spec.ts`](e2e/readme.spec.ts) runs the first example of the README and that of each framework as they are.

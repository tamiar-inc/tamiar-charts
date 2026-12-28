# Website

The site of the docs: TanStack Start, prerendered to static files, with [Fumadocs](https://fumadocs.dev) for the content and [coss ui](https://coss.com/ui) for the components. Cloudflare Workers serves it.

## Content

- `content/docs/*.mdx` are the pages, [`sidebar.ts`](src/lib/sidebar.ts) their order. A page without a place in it fails the build.
- The guide includes sections of the [README](../README.md) by their heading, so change them there.
- A `json chart` code block is a spec: the page shows the chart, and its code for every framework and as JSON; the choice is kept ([`code-choice.ts`](src/lib/code-choice.ts)). `<Props type="line" />` is the table of the props of a type. Both come from [`src/schema`](../src/schema) ([`remark-charts.ts`](src/lib/remark/remark-charts.ts)), and a wrong spec fails the build.
- A new chart type needs a page in `content/docs/charts/`. The home page shows its first example.
- The home page streams the first example in OpenUI Lang and as JSON ([`stream-demo.tsx`](src/components/home/stream-demo.tsx)), with the parser, the writer and the library of the [demo](../demo).

`@tamiar/charts` is the source in `../src`, not the package ([`tsconfig.json`](tsconfig.json)).

## For AI

| Path              | Content                                       |
| ----------------- | --------------------------------------------- |
| `/llms.txt`       | What to know, and links to all pages as `.md` |
| `/llms-full.txt`  | All pages in one file                         |
| `/docs/<slug>.md` | A page as Markdown, `index` for the overview  |
| `/docs/<slug>`    | The same with `Accept: text/markdown`         |

[`worker.ts`](worker.ts) does the last one and sets the content types.

## Development

Run `bun install` in the root of the repo too. Linting and formatting are those of the root.

```sh
bun install
bun run dev      # localhost:3000, with TanStack Devtools
bun run build    # to dist/client
bun run preview  # the built site with Wrangler, on localhost:8787
bun run check    # tsc, with the types of the docs and routes
bun run test     # bun test
bun run e2e      # playwright, after build
bun run og       # public/og.png, from a running dev server
bun run deploy   # after build
```

`cf` deploys what Wrangler bundles: with TanStack Start in `package.json`, `cf build` and `cf dev` run Vite instead, which knows nothing of `worker.ts`. Sign in once with `bunx cf auth login`; the login of Wrangler is not shared.

The domain is in [`site.ts`](src/lib/site.ts) and [`cloudflare.config.ts`](cloudflare.config.ts).

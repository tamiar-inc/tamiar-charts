import { createFileRoute, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import { ArrowRightIcon } from 'lucide-react'
import { CopyButton } from '@/components/copy-button'
import { StreamDemo } from '@/components/home/stream-demo'
import { LiveChart } from '@/components/live-chart'
import { Button } from '@/components/ui/button'
import { pageHead } from '@/lib/seo'
import { installCommand, tagline } from '@/lib/site'

const getCharts = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .handler(async () => {
    const [{ chartExamples }, { writeProgram }] = await Promise.all([
      import('@/lib/source'),
      import('../../../demo/openui/write-program.ts'),
    ])
    const examples = await chartExamples()
    const { spec } = examples[0]!
    return { examples, streamed: { spec, program: writeProgram(spec) } }
  })

export const Route = createFileRoute('/')({
  loader: () => getCharts(),
  head: () => pageHead({ description: `${tagline}.`, path: '/' }),
  component: Home,
})

const features = [
  {
    title: 'One plain spec',
    body: 'Every type takes the same props for the same things. Only the data is required.',
    slug: 'options',
  },
  {
    title: 'Made for models',
    body: 'A guide for the prompt, JSON Schema, and errors that say how to fix a spec.',
    slug: 'specs-from-a-model',
  },
  {
    title: 'Draws while it streams',
    body: 'Charts grow with a spec that is still being written, and never show half a number.',
    slug: 'streaming',
  },
  {
    title: 'Fast and responsive',
    body: 'Marks are painted on a canvas: 50,000 points, from 280 px wide.',
    slug: 'drawing',
  },
  {
    title: 'Truthful',
    body: 'Gaps stay gaps, bars start at 0, and what cannot be drawn truthfully says why.',
    slug: 'drawing',
  },
  {
    title: 'Fits your page',
    body: 'Text and background of your page, in light and dark. Presets from journals, tools and films, or a theme of your own.',
    slug: 'theming',
  },
]

function Home() {
  const { examples, streamed } = Route.useLoaderData()
  return (
    <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <section className="py-16 sm:py-24">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Charts from one plain JSON spec
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-lg text-pretty">
          For React, Vue, Svelte, Solid and pages without a framework. Easy to write by hand for a
          dashboard, and by a model for generative UI.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" render={<Link to="/docs/$" params={{ _splat: 'getting-started' }} />}>
            Get started
            <ArrowRightIcon />
          </Button>
          <div className="bg-card flex items-center gap-2 rounded-lg border py-1 ps-4 pe-1 font-mono text-sm">
            <code>{installCommand}</code>
            <CopyButton
              text={() => installCommand}
              label="Copy command"
              variant="ghost"
              size="icon-sm"
            />
          </div>
        </div>
        <div className="mt-14">
          <StreamDemo {...streamed} />
        </div>
      </section>

      <section aria-label="Features" className="border-t py-16">
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ title, body, slug }) => (
            <li key={title}>
              <h2 className="font-medium">
                <Link
                  to="/docs/$"
                  params={{ _splat: slug }}
                  className="underline-offset-4 hover:underline"
                >
                  {title}
                </Link>
              </h2>
              <p className="text-muted-foreground mt-2 text-sm leading-6">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="types" className="border-t py-16">
        <h2 id="types" className="text-3xl font-semibold tracking-tight">
          {examples.length} types
        </h2>
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {examples.map(({ slug, spec }) => (
            <li key={slug} className="bg-card flex min-w-0 flex-col rounded-2xl border">
              <div className="flex-1 p-5">
                <LiveChart spec={spec} />
              </div>
              <Link
                to="/docs/$"
                params={{ _splat: slug }}
                className="text-muted-foreground hover:text-foreground flex items-center justify-between border-t px-5 py-3 font-mono text-xs"
              >
                {spec.type}
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

import { createFileRoute, getRouteApi, Link, notFound } from '@tanstack/react-router'
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { DocsLayout } from '@/components/docs/docs-layout'
import { PageActions } from '@/components/docs/page-actions'
import { Toc, TocCollapsible, TocProvider } from '@/components/docs/toc'
import { mdxComponents } from '@/components/mdx'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { docChunk, docPath, loadDocModule, useDocModule } from '@/lib/doc-modules'
import { type NavPage, type NavSection, neighbours } from '@/lib/nav'
import { pageHead } from '@/lib/seo'
import { docsIntro, repoUrl } from '@/lib/site'
import { docsUrl, markdownUrl } from '@/lib/urls'

export const Route = createFileRoute('/docs/$')({
  // No server function: the chunk of a doc has its frontmatter, so navigation is one request.
  loader: async ({ params }) => {
    const slug = params._splat ?? ''
    if (!slug) return { slug, title: 'Docs', description: docsIntro }
    const path = docPath(slug)
    if (!path) throw notFound()
    const { frontmatter } = await loadDocModule(path)
    const { title, description = '' } = frontmatter
    return { slug, path, chunk: docChunk(path), title, description }
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { slug, title, description, chunk } = loaderData
    const head = pageHead({ title, description, path: docsUrl(slug), markdown: markdownUrl(slug) })
    // Hydration needs the chunk; without this it loads only after the entry runs.
    return chunk ? { ...head, links: [...head.links, { rel: 'modulepreload', href: chunk }] } : head
  },
  component: Page,
})

const rootRoute = getRouteApi('__root__')

function Page() {
  const { slug, path, title, description } = Route.useLoaderData()
  const nav = rootRoute.useLoaderData()
  const header = (editUrl?: string) => (
    <header className="flex flex-col gap-4 border-b pb-8">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="text-muted-foreground text-lg leading-relaxed">{description}</p>
      <PageActions markdownUrl={markdownUrl(slug)} editUrl={editUrl} />
    </header>
  )
  if (!path) return <Overview nav={nav} header={header()} />
  const editUrl = `${repoUrl}/blob/main/website/content/docs/${path}`
  return <Doc nav={nav} slug={slug} path={path} header={header(editUrl)} />
}

function Doc({
  nav,
  slug,
  path,
  header,
}: {
  nav: NavSection[]
  slug: string
  path: string
  header: ReactNode
}) {
  const { previous, next } = neighbours(nav, slug)
  const { default: MDX, toc } = useDocModule(path)
  return (
    <TocProvider toc={toc}>
      <DocsLayout nav={nav} aside={<Toc toc={toc} />}>
        <article className="mx-auto max-w-3xl">
          {header}
          <div className="mt-8">
            <TocCollapsible toc={toc} />
          </div>
          <div className="prose mt-8">
            <MDX components={mdxComponents} />
          </div>
          <nav
            aria-label="Previous and next page"
            className="mt-16 grid gap-4 border-t pt-8 sm:grid-cols-2"
          >
            {previous ? <Neighbour page={previous} direction="previous" /> : <span />}
            {next && <Neighbour page={next} direction="next" />}
          </nav>
        </article>
      </DocsLayout>
    </TocProvider>
  )
}

function Neighbour({ page, direction }: { page: NavPage; direction: 'previous' | 'next' }) {
  return (
    <Link
      to="/docs/$"
      params={{ _splat: page.slug }}
      className={`hover:bg-accent flex flex-col gap-1 rounded-xl border p-4 transition-colors ${direction === 'next' ? 'items-end text-end sm:col-start-2' : ''}`}
    >
      <span className="text-muted-foreground flex items-center gap-1 text-xs">
        {direction === 'previous' && <ArrowLeftIcon className="size-3.5" />}
        {direction === 'previous' ? 'Previous' : 'Next'}
        {direction === 'next' && <ArrowRightIcon className="size-3.5" />}
      </span>
      <span className="font-medium">{page.title}</span>
    </Link>
  )
}

function Overview({ nav, header }: { nav: readonly NavSection[]; header: ReactNode }) {
  return (
    <DocsLayout nav={nav}>
      <div className="mx-auto max-w-3xl">
        {header}
        {nav.map((section) => (
          <section key={section.title} className="mt-10">
            <h2 className="mb-4 text-lg font-semibold">{section.title}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {section.pages.map((page) => (
                <li key={page.slug}>
                  <Link
                    to="/docs/$"
                    params={{ _splat: page.slug }}
                    className="block h-full rounded-2xl"
                  >
                    <Card className="hover:bg-accent/50 h-full transition-colors">
                      <CardHeader>
                        <CardTitle>{page.title}</CardTitle>
                        <CardDescription>{page.description}</CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </DocsLayout>
  )
}

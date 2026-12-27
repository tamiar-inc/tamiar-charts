// Server only: imports every compiled doc.
import { docs } from 'collections/server'
import type * as PageTree from 'fumadocs-core/page-tree'
import { type InferPageType, llms, loader } from 'fumadocs-core/source'
import type { ChartSpec } from '@tamiar/charts/schema'
import type { NavSection } from './nav'
import { checkSidebar, sidebar, sidebarSlugs } from './sidebar'
import { siteName, siteUrl } from './site'
import { docsUrl, markdownUrl } from './urls'

export const source = loader({
  source: docs.toFumadocsSource(),
  baseUrl: docsUrl(''),
  pageTree: {
    transformers: [
      {
        // Search shows the names of the sections as breadcrumbs.
        root(): PageTree.Root {
          const names = new Map<string, string>()
          for (const path of this.storage.getFiles()) {
            const file = this.storage.read(path)
            if (file?.format === 'page') names.set(file.slugs.join('/'), file.data.title ?? '')
          }
          return {
            name: siteName,
            children: sidebar.flatMap(({ title, slugs }): PageTree.Node[] => [
              { type: 'separator', name: title },
              ...slugs.map((slug): PageTree.Item => ({
                type: 'page',
                name: names.get(slug) ?? slug,
                url: docsUrl(slug),
              })),
            ]),
          }
        },
      },
    ],
  },
})

type DocPage = InferPageType<typeof source>

checkSidebar(source.getPages().map((page) => page.slugs.join('/')))

export const getDoc = (slug: string): DocPage | undefined => source.getPage(slug.split('/'))

export const orderedDocs = (): DocPage[] => sidebarSlugs.map((slug) => getDoc(slug)!)

export function docsNav(): NavSection[] {
  return sidebar.map(({ title, slugs }) => ({
    title,
    pages: slugs.map((slug) => {
      const { data } = getDoc(slug)!
      return { slug, title: data.title, description: data.description ?? '' }
    }),
  }))
}

/** Processed Markdown with a title and the URL of the page. */
async function renderMarkdown({ data, slugs }: DocPage): Promise<string> {
  return [
    `# ${data.title}`,
    ...(data.description ? [`> ${data.description}`] : []),
    `URL: ${siteUrl}${docsUrl(slugs.join('/'))}`,
    await data.getText('processed'),
  ].join('\n\n')
}

export const docsLlms = llms(source, { renderPage: renderMarkdown })

/** The sections of `llms.txt` and of the overview, with links to the `.md` of each page. */
export function docsIndex(): string {
  return docsNav()
    .map(({ title, pages }) => {
      const links = pages.map(
        ({ slug, title: name, description }) =>
          `- [${name}](${siteUrl}${markdownUrl(slug)}): ${description}`,
      )
      return `## ${title}\n\n${links.join('\n')}`
    })
    .join('\n\n')
}

/** The first example of every chart type. */
export async function chartExamples(): Promise<{ slug: string; spec: ChartSpec }[]> {
  const pages = orderedDocs().filter(({ slugs }) => slugs[0] === 'charts')
  return Promise.all(
    pages.map(async ({ slugs, data }) => {
      const json = /```json\n([\s\S]+?)\n```/.exec(await data.getText('processed'))?.[1]
      return { slug: slugs.join('/'), spec: JSON.parse(json!) as ChartSpec }
    }),
  )
}

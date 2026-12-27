import { defineConfig, defineDocs } from 'fumadocs-mdx/config'
import { remarkCharts } from './src/lib/remark/remark-charts.ts'
import { remarkPageTitle } from './src/lib/remark/remark-page-title.ts'

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    // Without `headingIds: false`, headings end with `[#id]`.
    postprocess: { includeProcessedMarkdown: { headingIds: false } },
  },
})

export default defineConfig({
  mdxOptions: {
    // Comments of github-dark are 3.75:1 on dark code blocks; -default keeps them above 4.5:1.
    rehypeCodeOptions: { themes: { light: 'github-light', dark: 'github-dark-default' } },
    remarkPlugins: (plugins) => [remarkPageTitle, remarkCharts, ...plugins],
  },
})

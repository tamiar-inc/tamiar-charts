import { createFileRoute } from '@tanstack/react-router'
import { textResponse } from '@/lib/http'
import { installCommand, siteName, siteUrl, tagline } from '@/lib/site'
import { llmsFullUrl } from '@/lib/urls'

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () => {
        const [{ docsIndex }, { chartGuide }] = await Promise.all([
          import('@/lib/source'),
          import('@tamiar/charts/schema'),
        ])
        const body = [
          `# ${siteName}`,
          `> ${tagline}.`,
          `Install with \`${installCommand}\`. Every page of the docs is Markdown too: add \`.md\` to its URL, or send \`Accept: text/markdown\`. All of them in one file: ${siteUrl}${llmsFullUrl}`,
          'The components are in `@tamiar/charts/react`, `@tamiar/charts/vue`, `@tamiar/charts/svelte` and `@tamiar/charts/solid`, with the same names and props; `createChart` for pages without a framework is in `@tamiar/charts`. All need `@tamiar/charts/styles.css`.',
          // Without types, only the rules.
          chartGuide([]).trim(),
          docsIndex(),
        ]
        return textResponse(`${body.join('\n\n')}\n`)
      },
    },
  },
})

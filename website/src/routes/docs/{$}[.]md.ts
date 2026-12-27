import { createFileRoute } from '@tanstack/react-router'
import { markdownResponse, textResponse } from '@/lib/http'
import { docsIntro, siteUrl } from '@/lib/site'
import { docsUrl, markdownUrl } from '@/lib/urls'

export const Route = createFileRoute('/docs/{$}.md')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { docsIndex, docsLlms, getDoc } = await import('@/lib/source')
        const slug = params._splat ?? ''
        if (slug === 'index') {
          const url = `URL: ${siteUrl}${docsUrl('')}`
          return markdownResponse(`${['# Docs', url, docsIntro, docsIndex()].join('\n\n')}\n`)
        }
        const page = getDoc(slug)
        if (!page)
          return textResponse(`Not found. See ${siteUrl}${markdownUrl('')}\n`, undefined, 404)
        return markdownResponse(await docsLlms.page(page))
      },
    },
  },
})

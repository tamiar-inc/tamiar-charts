import { createFileRoute } from '@tanstack/react-router'

import { textResponse } from '@/lib/http'
import { sidebarSlugs } from '@/lib/sidebar'
import { siteUrl } from '@/lib/site'
import { docsUrl } from '@/lib/urls'

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () => {
        const paths = ['', docsUrl(''), ...sidebarSlugs.map(docsUrl)]
        const urls = paths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`)
        return textResponse(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
          'application/xml; charset=utf-8',
        )
      },
    },
  },
})

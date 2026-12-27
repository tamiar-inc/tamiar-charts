// Paths that routes, prerendering (vite.config.ts) and the Worker must agree on; Links use the typed route paths.

export const llmsUrl = '/llms.txt'
export const llmsFullUrl = '/llms-full.txt'
export const searchIndexUrl = '/api/search.json'
export const sitemapUrl = '/sitemap.xml'
export const robotsUrl = '/robots.txt'

/** The page of a slug, `""` for the overview. */
export function docsUrl(slug: string): string {
  return slug ? `/docs/${slug}` : '/docs'
}

export function markdownUrl(slug: string): string {
  return `/docs/${slug || 'index'}.md`
}

/** The `.md` URL of an HTML page that has one. */
export function alternateMarkdown(pathname: string): string | undefined {
  const path = pathname.replace(/\/+$/, '')
  if (path === docsUrl('')) return markdownUrl('')
  const slug = /^\/docs\/([^.]+)$/.exec(path)?.[1]
  return slug && markdownUrl(slug)
}

/** Text files whose Content-Type the Worker sets. */
export function isTextFile(pathname: string): boolean {
  return pathname.endsWith('.md') || pathname === llmsUrl || pathname === llmsFullUrl
}

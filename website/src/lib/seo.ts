import { siteName, siteUrl, tagline } from './site'

/** `<head>` of a page: title, description, canonical, Open Graph, and the Markdown version if any. */
export function pageHead({
  title,
  description,
  path,
  markdown,
}: {
  title?: string
  description: string
  path: string
  markdown?: string
}) {
  const fullTitle = title ? `${title} · ${siteName}` : siteName
  const url = `${siteUrl}${path}`
  return {
    meta: [
      { title: fullTitle },
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: siteName },
      { property: 'og:title', content: fullTitle },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      // Made by scripts/og.ts.
      { property: 'og:image', content: `${siteUrl}/og.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: `${siteName}: ${tagline}` },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'canonical', href: url },
      ...(markdown ? [{ rel: 'alternate', type: 'text/markdown', href: markdown }] : []),
    ],
  }
}

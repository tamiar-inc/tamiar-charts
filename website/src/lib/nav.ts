/** Navigation of the docs, from `sidebar.ts` with the texts of the pages; serializable for loaders. */
export interface NavPage {
  slug: string
  title: string
  description: string
}

export interface NavSection {
  title: string
  pages: NavPage[]
}

export function neighbours(
  nav: readonly NavSection[],
  slug: string,
): { previous?: NavPage; next?: NavPage } {
  const pages = nav.flatMap((section) => section.pages)
  const index = pages.findIndex((page) => page.slug === slug)
  if (index === -1) return {}
  return { previous: pages[index - 1], next: pages[index + 1] }
}

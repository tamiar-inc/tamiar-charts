export interface SidebarSection {
  title: string
  slugs: readonly string[]
}

/** The only source of the order of the docs; every file of content/docs/ appears once. */
export const sidebar: readonly SidebarSection[] = [
  {
    title: 'Guide',
    slugs: [
      'getting-started',
      'react',
      'vue',
      'svelte',
      'solid',
      'types',
      'options',
      'drawing',
      'streaming',
      'theming',
    ],
  },
  { title: 'Generative UI', slugs: ['specs-from-a-model', 'openui'] },
  {
    title: 'Trends and comparison',
    slugs: ['charts/line', 'charts/area', 'charts/bar', 'charts/slope', 'charts/kpi'],
  },
  {
    title: 'Parts of a whole',
    slugs: ['charts/pie', 'charts/donut', 'charts/proportion-bar', 'charts/map'],
  },
  {
    title: 'Distribution',
    slugs: ['charts/scatter', 'charts/boxplot', 'charts/histogram', 'charts/heatmap'],
  },
  {
    title: 'People',
    slugs: [
      'charts/funnel',
      'charts/retention-heatmap',
      'charts/retention-curve',
      'charts/lifecycle-bar',
      'charts/sankey',
      'charts/funnel-flow',
    ],
  },
  {
    title: 'Metrics and tables',
    slugs: ['charts/metric-tree', 'charts/tree', 'charts/network', 'charts/table'],
  },
]

export const sidebarSlugs: string[] = sidebar.flatMap((section) => section.slugs)

/** Throws unless the sidebar and the docs match one to one. */
export function checkSidebar(slugs: readonly string[]): void {
  const errors = [
    ...sidebarSlugs
      .filter((slug, index) => sidebarSlugs.indexOf(slug) !== index)
      .map((slug) => `"${slug}" appears more than once`),
    ...sidebarSlugs
      .filter((slug) => !slugs.includes(slug))
      .map((slug) => `"${slug}" has no file in content/docs/`),
    ...slugs
      .filter((slug) => !sidebarSlugs.includes(slug))
      .map((slug) => `content/docs/ has "${slug}", add it to a section`),
  ]
  if (errors.length > 0) throw new Error(`src/lib/sidebar.ts:\n- ${errors.join('\n- ')}`)
}

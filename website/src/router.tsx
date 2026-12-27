import { createRouter } from '@tanstack/react-router'

import { NotFound } from './components/site/not-found'
import { loadChartModule } from './lib/chart-module'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  return createRouter({
    routeTree,
    defaultPreload: 'intent',
    scrollRestoration: true,
    defaultNotFoundComponent: NotFound,
    // Redact numbers IDs in the order of rendering. A chart that came later than on the server would
    // shift those after it, and Redact would then render the page anew.
    async hydrate() {
      if (document.querySelector('.tc')) await loadChartModule().catch(() => {})
    },
  })
}

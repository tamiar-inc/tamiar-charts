import { createFileRoute } from '@tanstack/react-router'

import { NotFound } from '@/components/site/not-found'

// Prerendered as 404.html, which Workers Static Assets serves for unknown paths.
export const Route = createFileRoute('/404')({
  head: () => ({
    meta: [{ title: 'Page not found · Tamiar Charts' }, { name: 'robots', content: 'noindex' }],
  }),
  component: NotFound,
})

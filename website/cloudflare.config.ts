import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './worker.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'tamiar-charts-website',
    entrypoint,
    compatibilityDate: '2026-12-01',
    domains: ['charts.tamiar.com'],
    assets: {
      htmlHandling: 'auto-trailing-slash',
      notFoundHandling: '404-page',
      // Markdown negotiation and Content-Type; other paths skip the Worker.
      runWorkerFirst: ['/docs', '/docs/*', '/llms.txt', '/llms-full.txt'],
    },
    env: { ASSETS: bindings.assets() },
  },
})

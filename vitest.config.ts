import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte({ configFile: false })],
  // Svelte and Solid in a page. Their exports take Node for a server.
  resolve: { conditions: ['browser'] },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    testTimeout: 30_000,
    server: { deps: { inline: [/solid/] } },
  },
})

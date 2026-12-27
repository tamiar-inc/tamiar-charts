import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte({ configFile: false })],
  // Svelte in a page. Its exports take Node for a server.
  resolve: { conditions: ['browser'] },
  test: { include: ['test/**/*.test.{ts,tsx}'], testTimeout: 30_000 },
})

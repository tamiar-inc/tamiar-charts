import { defineConfig, devices } from '@playwright/test'

/** Tests the built site as Wrangler serves it; needs `bun run build` first. */
const port = Number(process.env.PORT ?? 8787)
const url = `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { baseURL: url },
  projects: (['light', 'dark'] as const).map((colorScheme) => ({
    name: colorScheme,
    use: { ...devices['Desktop Chrome'], colorScheme },
  })),
  webServer: {
    command: `bunx wrangler dev --port ${port}`,
    url,
    reuseExistingServer: !process.env.CI,
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
})

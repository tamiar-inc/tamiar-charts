import { defineConfig, devices } from '@playwright/test'

/** Another one lets two copies of the repo run at once. */
const port = Number(process.env.PORT ?? 5199)
const url = `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: url },
  webServer: {
    command: `bun run dev --port ${port} --strictPort`,
    url,
    reuseExistingServer: !process.env.CI,
  },
})

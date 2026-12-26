import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5199' },
  webServer: {
    command: 'bun run dev',
    url: 'http://localhost:5199',
    reuseExistingServer: !process.env.CI,
  },
})

import { defineConfig, devices } from '@playwright/test'

/** Another one lets two copies of the repo run at once. */
const port = Number(process.env.PORT ?? 5199)
const url = `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: devices['Desktop Chrome'],
  projects: [
    { name: 'react', use: { baseURL: url } },
    // What runs on the gallery. The rest is the same for all frameworks, or only for React.
    ...['vue', 'svelte', 'solid'].map((name) => ({
      name,
      use: { baseURL: `${url}/${name}/` },
      testMatch: ['gallery.spec.ts', 'canvas.spec.ts'],
    })),
  ],
  webServer: {
    command: `bun run dev --port ${port} --strictPort`,
    url,
    reuseExistingServer: !process.env.CI,
  },
})

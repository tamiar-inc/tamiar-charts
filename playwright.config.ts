import { defineConfig, devices } from '@playwright/test'

/** Another one lets two copies of the repo run at once. */
const port = Number(process.env.PORT ?? 5199)
const url = `http://localhost:${port}`

/** What runs on the gallery. The rest is the same for all frameworks, or only for React. */
const gallery = ['gallery.spec.ts', 'canvas.spec.ts']

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/pack.ts',
  reporter: 'list',
  projects: [
    { name: 'react', use: { ...devices['Desktop Chrome'], baseURL: url } },
    ...['vue', 'svelte', 'solid'].map((name) => ({
      name,
      use: { ...devices['Desktop Chrome'], baseURL: `${url}/${name}/` },
      testMatch: gallery,
    })),
    ...['Firefox', 'Safari'].map((name) => ({
      name: `react in ${name}`,
      use: { ...devices[`Desktop ${name}`], deviceScaleFactor: 1, baseURL: url },
      grepInvert: /@chromium/,
    })),
  ],
  webServer: {
    command: `bun run dev --port ${port} --strictPort`,
    url,
    reuseExistingServer: !process.env.CI,
  },
})

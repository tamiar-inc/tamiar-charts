import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { redact } from '@tanstack/redact/vite'
import react from '@vitejs/plugin-react'
import mdx from 'fumadocs-mdx/vite'
import { defineConfig } from 'vite'
import { sidebarSlugs } from './src/lib/sidebar.ts'
import {
  llmsFullUrl,
  llmsUrl,
  markdownUrl,
  robotsUrl,
  searchIndexUrl,
  sitemapUrl,
} from './src/lib/urls.ts'
import { docsBundle } from './src/lib/vite-docs.ts'

/** Prerendering finds pages by links only, and nothing links to these. */
const extraPages = [
  ...['', ...sidebarSlugs].map(markdownUrl),
  llmsUrl,
  llmsFullUrl,
  searchIndexUrl,
  sitemapUrl,
  robotsUrl,
  '/404',
].map((page) => ({ path: page }))

export default defineConfig({
  resolve: { tsconfigPaths: true },
  server: {
    port: 3000,
    // The library and README.md are outside of website/.
    fs: { allow: ['..'] },
  },
  // Redact also has to redirect the react imports of server dependencies.
  ssr: { noExternal: true },
  plugins: [
    // Has to be first; also removes the devtools from the build.
    devtools(),
    mdx(await import('./source.config.ts')),
    docsBundle(path.resolve('content/docs')),
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        failOnError: true,
        // `<path>.html`; `<path>/index.html` makes Workers redirect to a trailing slash.
        autoSubfolderIndex: false,
      },
      pages: extraPages,
    }),
    react(),
    redact(),
  ],
})

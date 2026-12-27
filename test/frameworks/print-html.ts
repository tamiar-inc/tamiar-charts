/** Prints the pages that a server sends, without and with stray keys: `bun print-html.ts vue`. */
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createServer } from 'vite'
import { served, strayKeys } from './scene.ts'

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  // As in the tests: with it, Svelte gives and expects other comments.
  server: { middlewareMode: true, hmr: false },
  plugins: [svelte({ configFile: false })],
})
const { frameworks } = (await server.ssrLoadModule(
  '/test/frameworks/index.ts',
)) as typeof import('./index.ts')
const { toHtml, strayKeys: moreKeys } = frameworks[process.argv[2]!]!
const strayed = served()
for (const { props } of strayed.charts) Object.assign(props, strayKeys, moreKeys)
console.log(JSON.stringify([await toHtml(served()), await toHtml(strayed)]))
await server.close()

/** Writes the types that the plugins of Vite make: of the docs, and of the routes. */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const server = await createServer({
  // Not that of a running dev server.
  cacheDir: mkdtempSync(join(tmpdir(), 'charts-types-')),
  server: { middlewareMode: true },
})
await server.close()
// The devtools would keep it running.
process.exit()

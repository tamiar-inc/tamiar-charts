import { globSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import type { Plugin } from 'rolldown'
import { transformSync } from 'rolldown/utils'
import { preprocess } from 'svelte/compiler'

const placeOf = (file: string) => `svelte/${basename(file)}`

/**
 * Publishes `.svelte` files as they are, only without types: the app has to compile them, because
 * what the compiler gives belongs to one version of Svelte, and is another for a server.
 */
export const svelteSource: Plugin = {
  name: 'svelte-source',
  resolveId: (id) => (id.endsWith('.svelte') ? { id: `./${placeOf(id)}`, external: true } : null),
  async generateBundle() {
    for (const file of globSync('src/svelte/*.svelte')) {
      const { code } = await preprocess(readFileSync(file, 'utf8'), {
        script: ({ content }) => ({
          code: `\n${withoutTypes(content)}`,
          attributes: {},
        }),
      })
      this.emitFile({ type: 'asset', fileName: placeOf(file), source: code })
    }
  },
}

function withoutTypes(script: string): string {
  const { code, errors } = transformSync('script.ts', script, {
    typescript: { onlyRemoveTypeImports: true, rewriteImportExtensions: true },
  })
  if (errors.length > 0) throw errors[0]
  return code
}

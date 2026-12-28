import { plugin } from 'bun'
import { compile, compileModule } from 'svelte/compiler'

const typescript = new Bun.Transpiler({ loader: 'ts' })
const read = (path: string) => Bun.file(path).text()

/** Compiles Svelte for a browser, and runes in `.svelte.ts` and `.svelte.test.ts`. */
plugin({
  name: 'svelte',
  setup(build) {
    build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
      const { js } = compile(await read(path), { filename: path, dev: true })
      return { contents: js.code, loader: 'js' }
    })
    build.onLoad({ filter: /\.svelte(\.test)?\.ts$/ }, async ({ path }) => {
      const source = typescript.transformSync(await read(path))
      const { js } = compileModule(source, { filename: path, dev: true })
      return { contents: js.code, loader: 'js' }
    })
  },
})

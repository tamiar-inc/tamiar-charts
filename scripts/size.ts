/** Prints what an app pays for each import, minified and gzipped, without the framework. */
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { build } from 'vite'

const source = readFileSync('src/react/index.ts', 'utf8')
const charts = [...source.matchAll(/export const (\w+)/g)].map((match) => match[1]!)
const imports: [string, string][] = [
  ...charts.map((name): [string, string] => [name, `export { ${name} } from './dist/react.js'`]),
  ['everything in ./react', `export * from './dist/react.js'`],
  ['one type in ./vue', `export { LineChart } from './dist/vue.js'`],
  ['everything in ./vue', `export * from './dist/vue.js'`],
  ['one type in ./svelte', `export { LineChart } from './dist/svelte.js'`],
  ['everything in ./svelte', `export * from './dist/svelte.js'`],
  ['one type in ./solid', `export { LineChart } from './dist/solid.js'`],
  ['everything in ./solid', `export * from './dist/solid.js'`],
  ['one type in .', `export { createChart, LineChart } from './dist/index.js'`],
  ['everything in .', `export * from './dist/index.js'`],
  ['./themes', `export * from './dist/themes.js'`],
  ['./schema (with zod)', `export * from './dist/schema.js'`],
  ['./openui (with zod)', `export * from './dist/openui.js'`],
]

const entry = `${process.cwd()}/entry.js`

const kilobytes = (code: string | Uint8Array) => `${(gzipSync(code).length / 1000).toFixed(1)} kB`

for (const [name, code] of imports) {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      svelte({ configFile: false }),
      {
        name: 'entry',
        resolveId: (id) => (id === entry ? id : null),
        load: (id) => (id === entry ? code : null),
      },
    ],
    build: {
      write: false,
      minify: true,
      lib: { entry, formats: ['es'] },
      rolldownOptions: {
        external: [/^react/, /^vue$/, /^svelte/, /^solid-js$/, /^@solidjs/, /^@openuidev/],
      },
    },
  })
  const output = [result].flat().flatMap((bundle) => ('output' in bundle ? bundle.output : []))
  const chunks = output.filter((chunk) => chunk.type === 'chunk')
  const size = (isEntry: boolean) =>
    kilobytes(
      chunks
        .filter((chunk) => chunk.isEntry === isEntry)
        .map(({ code }) => code)
        .join(''),
    )
  const later = chunks.length > 1 ? ` and ${size(false)} when a map is shown` : ''
  console.log(name.padEnd(22), size(true) + later)
}
console.log('styles.css'.padEnd(22), kilobytes(readFileSync('dist/styles.css')))

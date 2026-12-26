/** Prints what an app pays for each import, minified and gzipped, without React. */
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const imports: [string, string][] = [
  ...['LineChart', 'AreaChart', 'BarChart', 'SlopeChart', 'NumberChart', 'Chart'].map(
    (name): [string, string] => [name, `export { ${name} } from './dist/index.js'`],
  ),
  ['everything in .', `export * from './dist/index.js'`],
  ['./schema (with zod)', `export * from './dist/schema.js'`],
]

const entry = `${process.cwd()}/entry.js`

const kilobytes = (code: string | Uint8Array) => `${(gzipSync(code).length / 1000).toFixed(1)} kB`

for (const [name, code] of imports) {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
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
      rolldownOptions: { external: [/^react/] },
    },
  })
  const output = [result].flat().flatMap((bundle) => ('output' in bundle ? bundle.output : []))
  const chunks = output.map((chunk) => (chunk.type === 'chunk' ? chunk.code : ''))
  console.log(name.padEnd(22), kilobytes(chunks.join('')))
}
console.log('styles.css'.padEnd(22), kilobytes(readFileSync('dist/styles.css')))

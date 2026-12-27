/** Checks templates of Vue; vue-tsc cannot run TypeScript 7 yet. */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { run } = require('vue-tsc') as typeof import('vue-tsc')
run(require.resolve('typescript-6/lib/tsc'))

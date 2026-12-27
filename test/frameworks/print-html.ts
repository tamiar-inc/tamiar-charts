/** Prints the pages that a server sends, without and with stray keys: `bun print-html.ts vue`. */
import { frameworks } from './index.ts'
import { served, strayKeys } from './scene.ts'

const { toHtml } = frameworks[process.argv[2]!]!
const strayed = served()
for (const { props } of strayed.charts) Object.assign(props, strayKeys)
console.log(JSON.stringify([await toHtml(served()), await toHtml(strayed)]))

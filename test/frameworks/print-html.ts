/** Prints the page that a server sends: `bun print-html.ts vue`. */
import { frameworks } from './index.ts'
import { served } from './scene.ts'

console.log(await frameworks[process.argv[2]!]!.toHtml(served()))

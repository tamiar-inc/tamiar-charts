import { react } from './react.tsx'
import type { Framework } from './scene.ts'
import { solid } from './solid.ts'
import { svelte } from './svelte.ts'
import { vue } from './vue.ts'

/** Every framework passes the same contract. */
export const frameworks: Record<string, Framework> = { react, vue, svelte, solid }

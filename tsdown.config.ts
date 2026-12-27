import { defineConfig } from 'tsdown'
import { svelteSource } from './scripts/svelte-source.ts'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react/index.ts',
    vue: 'src/vue/index.ts',
    svelte: 'src/svelte/index.ts',
    'svelte/core': 'src/svelte/core.ts',
    solid: 'src/solid/index.ts',
    schema: 'src/schema/index.ts',
    openui: 'src/openui/index.ts',
    themes: 'src/themes/index.ts',
  },
  plugins: [svelteSource],
  platform: 'browser',
  dts: { tsgo: { runExternalCode: true } },
  copy: 'src/styles.css',
  publint: true,
  attw: { profile: 'esm-only', excludeEntrypoints: ['styles.css'] },
})

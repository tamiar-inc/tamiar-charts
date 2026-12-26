import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts', schema: 'src/schema/index.ts' },
  platform: 'browser',
  dts: true,
  copy: 'src/styles.css',
  publint: true,
  attw: { profile: 'esm-only', excludeEntrypoints: ['styles.css'] },
})

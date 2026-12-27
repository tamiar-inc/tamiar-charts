import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react/index.ts',
    schema: 'src/schema/index.ts',
    openui: 'src/openui/index.ts',
  },
  platform: 'browser',
  dts: true,
  copy: 'src/styles.css',
  publint: true,
  attw: { profile: 'esm-only', excludeEntrypoints: ['styles.css'] },
})

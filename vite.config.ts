import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { devtools } from '@tanstack/devtools-vite'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

/** The others with JSX are React's. */
const solidFiles = /\/demo\/solid\//

export default defineConfig({
  root: 'demo',
  plugins: [
    devtools(),
    react({ exclude: solidFiles }),
    vue(),
    svelte({ configFile: false }),
    solid({ include: solidFiles, performanceTracks: false }),
  ],
  server: { port: 5199 },
})

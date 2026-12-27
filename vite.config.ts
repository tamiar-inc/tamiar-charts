import { svelte } from '@sveltejs/vite-plugin-svelte'
import { devtools } from '@tanstack/devtools-vite'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'demo',
  plugins: [devtools(), react(), vue(), svelte({ configFile: false })],
  server: { port: 5199 },
})

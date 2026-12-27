import { devtools } from '@tanstack/devtools-vite'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'demo',
  plugins: [devtools(), react(), vue()],
  server: { port: 5199 },
})

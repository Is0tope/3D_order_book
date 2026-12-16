import { defineConfig } from 'vite'

export default defineConfig({
  resolve: {
    alias: {
      // Required because #gui uses an in-DOM Vue template in index.html
      vue: 'vue/dist/vue.esm-bundler.js',
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})

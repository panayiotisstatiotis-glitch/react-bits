import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Fixed file names so the build can be published as page + app.js + app.css.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    cssCodeSplit: false,
    rollupOptions: {
      output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]', inlineDynamicImports: true },
    },
  },
})

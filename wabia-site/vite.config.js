import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Four pages: home and the quote request page load src/main.jsx (which reads body[data-page]); the two sample websites
// load their own small entries, src/sample.jsx and src/loopwright/main.js.
export default defineConfig(({ command, isPreview }) => ({
  // In development every page gets a switch to worst-case words and prices (dev/worst-case). It is never built.
  plugins: [react({ jsxImportSource: command === 'serve' && !isPreview ? '/dev/worst-case' : 'react' })],
  build: {
    rollupOptions: {
      input: {
        main: new URL('./index.html', import.meta.url).pathname,
        quote: new URL('./quote.html', import.meta.url).pathname,
        sample: new URL('./sample.html', import.meta.url).pathname,
        'sample-landing': new URL('./sample-landing.html', import.meta.url).pathname
      }
    }
  }
}));

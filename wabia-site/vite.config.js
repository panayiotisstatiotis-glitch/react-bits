import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Safari starts module scripts without waiting for the stylesheet, so a page could begin before its colours and sizes are
// in. An inline script at the top of <body> holds the page, and so its modules, until they are.
const stylesFirst = {
  name: 'styles-first',
  transformIndexHtml: () => [{ tag: 'script', children: '0', injectTo: 'body-prepend' }]
};

// Three pages: home and the quote request page load src/main.jsx (which reads body[data-page]); the sample website loads
// its own small entry, src/loopwright/main.js.
export default defineConfig(({ command, isPreview }) => ({
  // In development every page gets a switch to worst-case words and prices (dev/worst-case). It is never built.
  plugins: [stylesFirst, react({ jsxImportSource: command === 'serve' && !isPreview ? '/dev/worst-case' : 'react' })],
  build: {
    rollupOptions: {
      input: {
        main: new URL('./index.html', import.meta.url).pathname,
        quote: new URL('./quote.html', import.meta.url).pathname,
        sample: new URL('./sample.html', import.meta.url).pathname
      }
    }
  }
}));

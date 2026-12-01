// Builds dist/page.html for publishing: inline CSS, app.js beside it as a supporting file.
import { readFileSync, writeFileSync } from 'node:fs'

const css = readFileSync('dist/app.css', 'utf8')
writeFileSync(
  'dist/page.html',
  `<title>Kyrillou Opening Studies</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Commissioner:wght@300..600&family=Noto+Serif+Display:ital,wght@0,300..600;1,300..600&display=swap">
<style>${css}</style>
<div id="root"></div>
<noscript><p style="padding:24px">These opening studies need JavaScript and WebGL.</p></noscript>
<script type="module" src="app.js"></script>
`,
)
console.log('dist/page.html written')

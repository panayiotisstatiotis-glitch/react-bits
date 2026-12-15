import '@fontsource-variable/noto-serif-display/wght.css'
import '@fontsource-variable/commissioner/wght.css'
import '../src/styles/tokens.css'

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <head>
        <title>Page not found · Kyrillou Eyecare</title>
      </head>
      <body>
        <main style={{ padding: '2rem var(--gutter-r) 2rem var(--gutter-l)' }}>
          <h1>Kyrillou Eyecare</h1>
          <p>
            Page not found. <a href="/b/en/">Home</a> · <a href="/b/el/" lang="el">Αρχική</a> · <a href="/b/ru/" lang="ru">Главная</a>
          </p>
        </main>
      </body>
    </html>
  )
}

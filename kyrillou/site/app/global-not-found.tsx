import '@fontsource-variable/noto-serif-display/wght.css'
import '@fontsource-variable/commissioner/wght.css'
import '../src/styles/tokens.css'

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main>
          <h1>Kyrillou Eyecare</h1>
          <p>
            Page not found. <a href="/en/">Home</a> · <a href="/el/" lang="el">Αρχική</a> · <a href="/ru/" lang="ru">Главная</a>
          </p>
        </main>
      </body>
    </html>
  )
}

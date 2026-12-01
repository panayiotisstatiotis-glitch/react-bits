import type { ReactNode } from 'react'
import '@fontsource-variable/noto-serif-display/standard.css'
import '@fontsource-variable/commissioner/wght.css'
import '../../src/styles/tokens.css'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

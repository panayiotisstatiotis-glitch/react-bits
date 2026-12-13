import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/manrope/wght.css'
import '../../src/styles/tailwind.css'

// The staff admin panel: its own root layout in site B's colours, and kept out of search engines.
export const metadata: Metadata = { title: 'Kyrillou Eyecare admin', robots: { index: false, follow: false } }
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#0e0c0a', colorScheme: 'dark' }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-obsidian font-sans text-bone antialiased">{children}</body>
    </html>
  )
}

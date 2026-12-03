import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { globalNotFound: true, inlineCss: true }, // CSS in the HTML: one less round trip before first paint
}

export default config

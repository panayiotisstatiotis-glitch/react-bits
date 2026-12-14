import type { NextConfig } from 'next'

const config: NextConfig = {
  trailingSlash: true,
  // The test builds (scripts/build-fixture.mjs) sit beside the real one: .next-fixture and the like.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: { unoptimized: true },
  experimental: { globalNotFound: true, inlineCss: true }, // CSS in the HTML: one less round trip before first paint
}

export default config

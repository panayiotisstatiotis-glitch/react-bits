import type { NextConfig } from 'next'

const config: NextConfig = {
  trailingSlash: true,
  // The test builds (scripts/build-fixture.mjs) sit beside the real one: .next-fixture and the like.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: { unoptimized: true },
  experimental: { globalNotFound: true, inlineCss: true }, // CSS in the HTML: one less round trip before first paint
  // The plain address is site B in English. A lasting redirect, so Google lists site B's page in its place.
  redirects: async () => [{ source: '/', destination: '/b/en/', permanent: true }],
}

export default config

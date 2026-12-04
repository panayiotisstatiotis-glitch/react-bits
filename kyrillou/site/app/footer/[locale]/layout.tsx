// The cinematic-footer version of the site: the same <html>, head and metadata as app/[locale]/
// (its canonical links stay on /en/ and /el/, so search engines index only the main site).
export { default, generateMetadata, generateStaticParams, viewport } from '../../[locale]/layout.tsx'
export const dynamicParams = false

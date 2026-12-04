// Tailwind only rewrites stylesheets that use it (src/styles/tailwind.css); the shop's own CSS passes through unchanged.
export default { plugins: { '@tailwindcss/postcss': {} } }

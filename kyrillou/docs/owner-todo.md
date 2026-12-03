# Owner checklist: what the site still needs from you

Everything here is visible as "TODO" or "VERIFY" in the page, or is a setting that is wrong until you change it. Paths are inside `kyrillou/site/`.

## Content only you can supply

| # | What | Where it appears | What to do |
|---|---|---|---|
| 1 | **Six real frames**: photo, name, brand, material, colourways (Panto, Line, Cat-eye, Aviator, Round, Flex are placeholders) | Collections scene (eye-chart index, the six frame cards with a "Frame photo — TODO" tag and a TODO tag next to each name), the 360° viewer, the lookbook list without JavaScript | Send photos, names, brands, materials and colourways. Data lives in `src/content/frames.ts`; photos and 3D models in `src/content/assets.ts`, `assets-src/`, `scripts/optimize-assets.mjs`. |
| 2 | **Constantina's photo** (real photo only; no AI likeness) | Optometrist section: dashed "Photo of Constantina — TODO" box | Supply a portrait; it replaces `.photo-slot` in `src/sections/Optometrist.tsx`. |
| 3 | **Constantina's MSc (VERIFY)** | Optometrist section: "MSc in Optometry, England" with a VERIFY tag (`src/i18n/en.ts` `credential`, `src/i18n/el.ts`) | Confirm degree, title and country, then remove the VERIFY tag. |
| 4 | **Logo file** | Not shown yet; the header and footer use the text name "Kyrillou Eyecare"; the OG images show the name in type | Supply SVG/PNG; decide where it goes (footer `.brand-mark`, JSON-LD `logo`). |
| 5 | **WhatsApp number** | Not wired yet (no WhatsApp link in the page) | Send the number; a `https://wa.me/<number>` link can sit beside Call in the Visit panel and footer (`src/sections/Visit.tsx`, `Footer.tsx`, `src/lib/shop.ts`). |
| 6 | **Full brand list** ("there are more") | Brands wall, ending "and more in store" (`src/content/brands.ts`, 13 brands now). Balenciaga and Ray-Ban were only partly visible in the shop video and need confirming. | Send the complete list and confirm those two. |
| 7 | **Native Greek check of all copy** | Every Greek string: `src/i18n/el.ts`, plus Greek frame materials/colourways in `src/content/frames.ts` | Have a Greek speaker read `/el/` end to end (headline «Δες τη διαφορά.», hours, buttons, the "Ask about this frame in store" line, meta title/description and OG text). |

## Settings and one-off jobs

| # | What | How |
|---|---|---|
| 8 | **Domain (`SITE_URL`)**: currently `https://example.com`, so canonical, hreflang, sitemap, JSON-LD and Open Graph point at the wrong host | Build with the real domain: `SITE_URL=https://yourdomain.com npm run build` (set it as an environment variable in Vercel or Cloudflare Pages). |
| 9 | **Re-bake the Paphos map** when OpenStreetMap's Overpass API answers (the committed map is the last good bake / fallback) | `cd kyrillou/site && node scripts/bake-map.mjs`, then check `public/map/paphos.json` and rebuild. The page credits "© OpenStreetMap contributors". |
| 10 | **Run `/skills-main:review-animations` yourself**. Agents cannot invoke it here, so a different audit (`improve-animations`, `remove-animations`, `animation-performance`) stood in for it | In Claude Code run the skill on `kyrillou/site`; the motion is in `src/scene/*`, `src/styles/site.css`. |
| 11 | **Test on a real phone and a real laptop GPU** | The 3D frame rate could not be measured here (software GL). Check scrolling stays at 60 fps, the Collections and map dive, and the Pause motion button. |
| 12 | **OG images** (`public/og-en.png`, `og-el.png`) are captured from the opening scene | Re-capture if the opening changes, or when a logo is added. |

## Updating the Google review count

The line "5.0 on Google · 8 reviews" is plain text, not fetched live.

1. Check the current rating and count on the Google listing (the link the line points to is `SHOP.reviewsUrl` in `src/lib/shop.ts`).
2. Edit `reviews.rating` in `src/i18n/en.ts` ("5.0 on Google · 8 reviews") **and** `src/i18n/el.ts` ("5.0 στο Google · 8 κριτικές"). Both languages must change, or the Greek page will disagree.
3. Rebuild and redeploy (`npm run build`). No other file mentions the count.

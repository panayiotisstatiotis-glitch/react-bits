# Owner checklist: what the site still needs from you

Paths are inside `kyrillou/site/`.

## Photos

| # | What | Why | What to do |
|---|---|---|---|
| 1 | **The original shop video** | The only copy we have is 268×480 pixels (a phone preview), so every photo on the site is that small and looks soft on a laptop. | Send the file straight from the phone (AirDrop, or a cloud link set to original quality). Then set `VIDEO` in `src/content/photos.ts` to its size and run `node scripts/photos.mjs path/to/video.mov`. The same moments are cut again, sharper; nothing else changes. |
| 2 | **Your Google Business Profile photos** | Sharper photos of the shopfront and displays. | Download only the photos you posted (business.google.com → Photos → "By owner"), never customers' photos, into `assets/google/`. Keep the originals unedited. |
| 3 | **A photo of Constantina, or of the exam room** | Neither appears in the video, so the optometrist section shows the counter for now. | Send a real photo, taken with her consent. It goes in `src/sections/Optometrist.tsx` (the one marked comment there). |

## Facts to confirm

| # | What | What to do |
|---|---|---|
| 4 | **Constantina's degree** | "MSc in Optometry, England" is left off the site until you confirm the degree, title and country. |
| 5 | **Brand list** | The site lists 13 brands and "and more in store" (`src/content/brands.ts`). Balenciaga and Ray-Ban were only partly visible in the video: please confirm them, and send any brands that are missing. |
| 6 | **Greek copy** | Have a native Greek speaker read `/el/` end to end (`src/i18n/el.ts`). |
| 7 | **Logo and WhatsApp** (optional) | The site uses the name in type. Send a logo file (SVG or PNG) and a WhatsApp number if you want them on the page. |

## Settings

| # | What | How |
|---|---|---|
| 8 | **Domain (`SITE_URL`)** | It is `https://example.com` until set, so canonical links, hreflang, the sitemap and the structured data point at the wrong host. Build with `SITE_URL=https://yourdomain.com npm run build` (an environment variable in Vercel or Cloudflare Pages). |
| 9 | **Check the map** | Google could not be reached from the machine that built the site, so the embedded map was not checked. Open `/en/#visit` and make sure the pin is on the shop. The embed searches the listing by name and address (no key needed). If it shows the wrong place, get a Maps Embed API key and use `https://www.google.com/maps/embed/v1/place?key=YOUR_KEY&q=place_id:ChIJZ5ByjZgH5xQRPqAQ7rplSpk` in `SHOP.mapEmbed` (`src/lib/shop.ts`). |

## Updating the Google review count

The line "5.0 on Google · 8 reviews" is typed, not fetched live.

1. Check the rating and count on the Google listing (`SHOP.reviewsUrl` in `src/lib/shop.ts`).
2. Edit `reviews.rating` in `src/i18n/en.ts` and `src/i18n/el.ts`. Change both, or the Greek page will disagree.
3. Rebuild and redeploy (`npm run build`).

## Photos on the site

Every photo is a frame of the owner's walkthrough video, cut at the second shown and only cropped (`src/content/photos.ts`). No photo is generated, retouched, enlarged or "enhanced".

| Photo | Second in the video | Shows |
|---|---|---|
| shopfront | 0:23.6 | The shopfront and navy sign |
| interior | 0:59.7 | White shelving walls, Ferragamo stands |
| counter | 1:54 | The counter, fitting mirror, Persol tower |
| best-seller-wall | 1:18 | The Best Seller wire wall |
| prada-shelves | 1:28.4 | Glass shelves under the Prada sign |
| ferragamo-cubes | 1:02.4 | Ferragamo sunglasses in white cubes |
| sunglasses-shelves | 1:08.4 | Rows of sunglasses on glass shelves |
| mirror-lens-column | 2:36.1 | Coloured mirror lenses |
| red-unit-sunglasses | 2:50 | The red display unit, sunglasses |
| sport-sunglasses | 2:56 | Sports sunglasses on an acrylic stand |
| optical-columns | 2:14 | Optical frames on white columns |
| optical-stairs | 2:20 | Frame columns by the staircase |
| optical-red-unit | 2:46.3 | Optical frames in the red unit |
| kids-sunglasses | 2:38.4 | Children's sunglasses by a gold mirror |
| kids-shelves | 2:34.4 | Children's sunglasses beside optical frames |
| interior-walk (clip) | 0:57.5, 7 s | The slow walk into the shop, muted loop |

Frames with a recognisable customer, a face in a mirror, a cartoon character board, or motion blur were left out.

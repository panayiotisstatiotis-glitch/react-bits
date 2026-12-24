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
| 4 | **Constantina's qualifications** | The site says "BSc (Hons), MCOptom", as the shop sent it in December 2026; an earlier note said "MSc in Optometry, England". Have her confirm the letters after her name. MCOptom is only for current members of the UK's College of Optometrists. |
| 5 | **Brand list** | The site lists 13 brands and "and more in store" (`src/content/brands.ts`). Balenciaga and Ray-Ban were only partly visible in the video: please confirm them, and send any brands that are missing. |
| 6 | **Greek, English and Russian copy** | Have a native Greek speaker read `/b/el/` end to end (`src/i18n/el.ts`). The English and Russian texts about Constantina and children's myopia are translations of the shop's Greek (`src/i18n/en.ts`, `src/i18n/ru.ts`): have them read too, above all the spelling of her name. |
| 7 | **Logo and WhatsApp** (optional) | The site uses the name in type, and the browser-tab icon (`app/icon.svg`) is a placeholder gold "K". Send a logo file (SVG or PNG) to replace both, and a WhatsApp number if you want it on the page. |

## Settings

| # | What | How |
|---|---|---|
| 8 | **Domain (`SITE_URL`)** | Canonical links, hreflang, the sitemap, the structured data and the links in emails use `https://kyrilloueyecare.com`. Set `SITE_URL` (an environment variable in Vercel) only to build a copy on another address. |
| 9 | **Check the map** | Google could not be reached from the machine that built the site, so the embedded map was not checked. Open `/en/#visit` and make sure the pin is on the shop. The embed searches the listing by name and address (no key needed). If it shows the wrong place, get a Maps Embed API key and use `https://www.google.com/maps/embed/v1/place?key=YOUR_KEY&q=place_id:ChIJZ5ByjZgH5xQRPqAQ7rplSpk` in `SHOP.mapEmbed` (`src/lib/shop.ts`). |

## Updating the Google rating

The line "5.0 on Google" and the five gold stars above it are typed, not fetched live. The number of reviews is left out on purpose, so it never goes out of date.

1. Check the rating on the Google listing (`SHOP.reviewsUrl` in `src/lib/shop.ts`).
2. Edit `reviews.rating` in `src/i18n/en.ts` and `src/i18n/el.ts`. Change both, or the Greek page will disagree.
3. The stars are always five (`src/sections/Reviews.tsx`). If the rating drops below 4.8, remove the `<svg className="stars">` line so the picture never says more than the number.
4. Rebuild and redeploy (`npm run build`).

## Photos on the site

Every photo is a frame of the owner's walkthrough video, cut at the second shown and only cropped (`src/content/photos.ts`). No photo is generated, retouched, enlarged or "enhanced".

| Photo | Second in the video | Shows | Used in |
|---|---|---|---|
| shopfront | 0:23.6 | The shopfront and navy sign | Opening strip, first photo |
| interior | 0:59.7 | White shelving walls, Ferragamo stands | Not used (spare) |
| counter | 1:54 | The counter, fitting mirror, Persol tower | Optometrist (stand-in, see item 3) |
| best-seller-wall | 1:18 | The Best Seller wire wall | Opening strip; Collections, Sunglasses |
| prada-shelves | 1:28.4 | Glass shelves under the Prada sign | Opening strip; Brands |
| ferragamo-cubes | 1:02.4 | Ferragamo sunglasses in white cubes | Opening strip; Collections, Sunglasses |
| sunglasses-shelves | 1:08.4 | Rows of sunglasses on glass shelves | Collections, Sunglasses |
| mirror-lens-column | 2:36.1 | Coloured mirror lenses | Opening strip; Collections, Sunglasses |
| red-unit-sunglasses | 2:50 | The red display unit, sunglasses | Opening strip; Collections, Sunglasses |
| sport-sunglasses | 2:56 | Sports sunglasses on an acrylic stand | Collections, Sunglasses |
| optical-columns | 2:14 | Optical frames on white columns | Opening strip; Collections, Optical |
| optical-stairs | 2:20 | Frame columns by the staircase | Collections, Optical |
| optical-red-unit | 2:46.3 | Optical frames in the red unit | Opening strip; Collections, Optical |
| kids-sunglasses | 2:38.4 | Children's sunglasses by a gold mirror | Opening strip; Collections, Kids |
| kids-shelves | 2:34.4 | Children's sunglasses beside optical frames | Collections, Kids |
| interior-walk (clip) | 0:57.5, 7 s | The slow walk into the shop, muted loop | Opening strip, second frame (its poster is a still from the same clip) |

Frames with a recognisable customer, a face in a mirror, a cartoon character board, or motion blur were left out.

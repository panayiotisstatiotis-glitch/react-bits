// Constantina's portrait, from the photo the shop sent (photos-src/constantina.jpg, 738×1600). Crop only: it
// leaves out the screenshot's crop button above and the papers and phone on her desk below. No retouching, no upscaling.
import sharp from 'sharp'
const base = sharp('photos-src/constantina.jpg').extract({ left: 69, top: 330, width: 600, height: 1000 })
for (const w of [360, 600]) {
  const img = base.clone().resize(w)
  await img.clone().avif({ quality: 62, effort: 6 }).toFile(`public/photos/constantina-${w}.avif`)
  await img.clone().webp({ quality: 80 }).toFile(`public/photos/constantina-${w}.webp`)
}

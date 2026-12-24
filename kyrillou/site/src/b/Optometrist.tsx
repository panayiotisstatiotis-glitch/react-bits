import { Eye, Glasses, Smile, Timer } from 'lucide-react';
import type { Dict } from '../i18n/index.ts';
import { arch, heading } from './ui.ts';

const ICONS = [Eye, Glasses, Timer, Smile]; // one per service, in the dictionary's order

/**
 * Constantina: her photo, her name and qualifications, her introduction and her services, exactly as the dictionary
 * has them, in a lacquered panel. Tablets keep the services in one column: two would be too narrow for the words.
 */
export default function Optometrist({ t }: { t: Dict }) {
  return (
    <section id="optometrist" aria-labelledby="b-optometrist" className="px-3 md:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 rounded-[2rem] border border-accent/25 gloss px-6 py-14 md:grid-cols-[minmax(0,240px)_1fr] md:items-center md:p-10 lg:grid-cols-[minmax(0,300px)_1fr] lg:gap-x-16 lg:gap-y-12 lg:p-16">
        {/* The photo the shop sent, cropped only (scripts/portrait.mjs); 600px wide, so shown at 300px at most. */}
        <picture
          className={`mx-auto block w-full max-w-[260px] rim-gold md:max-w-[300px] [&_img]:size-full [&_img]:object-cover ${arch}`}
        >
          <source
            type="image/avif"
            srcSet="/photos/constantina-360.avif 360w, /photos/constantina-600.avif 600w"
            sizes="(min-width: 1024px) 300px, (min-width: 768px) 240px, 260px"
          />
          <img
            src="/photos/constantina-600.webp"
            srcSet="/photos/constantina-360.webp 360w, /photos/constantina-600.webp 600w"
            sizes="(min-width: 1024px) 300px, (min-width: 768px) 240px, 260px"
            width={600}
            height={1000}
            alt={t.optometrist.photo}
            loading="lazy"
            decoding="async"
          />
        </picture>
        <div>
          <h2 id="b-optometrist" className={heading}>
            {t.optometrist.name}
          </h2>
          <p className="mt-3 text-lg font-semibold text-accent">{t.optometrist.role}</p>
          <p className="mt-8 text-xl font-bold leading-snug md:text-2xl md:leading-snug">{t.optometrist.lead}</p>
          <p className="mt-4 max-w-[62ch] text-lg leading-relaxed text-pretty text-bone/80">{t.optometrist.about}</p>
        </div>
        <p className="text-xl font-semibold leading-snug text-balance">{t.optometrist.promise}</p>
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          {t.optometrist.services.map((service, i) => {
            const Icon = ICONS[i];
            return (
              <li key={service} className="flex items-center gap-4 text-lg font-semibold leading-snug">
                <span className="grid size-12 shrink-0 place-items-center rounded-full gloss-gold text-obsidian">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                {service}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

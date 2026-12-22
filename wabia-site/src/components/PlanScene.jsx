import { useLenis } from 'lenis/react';
import { useRef } from 'react';
import { gsap, reduceMotion, ScrollTrigger, useGSAP } from '../motion.js';

// Screens big enough to hold the stage and show each card on its own before all three together (hold), and the other
// desktop sizes, where the cards rise in instead (wide). Taller cards can pass bigger screens via the media prop.
const MEDIA = {
  hold: '(min-width: 1000px) and (min-height: 760px)',
  wide: '(min-width: 1000px) and (max-height: 759px)'
};

// The price-card scene shared by website pricing and online shops. On wide, tall screens the stage holds while each
// card takes the centre on its own, then all three spread into their columns to compare. Elsewhere the cards rise in
// as they arrive. Either way every change finishes by itself once it starts, wherever the scroll stops, and each card
// comes alive once: its price rolls up and its features fade in.
// names: the cards' names (for the counter); label: the counter's word ("Plan 1 of 3"); media: { hold, wide } screen
// sizes (see MEDIA); children: the three .ticket cards, each in a .ticket-slot.
export default function PlanScene({ names, label, media = MEDIA, children }) {
  const rootRef = useRef(null);
  const lenisRef = useRef(null);
  lenisRef.current = useLenis();
  const count = [...names.map((n, i) => `${label} ${i + 1} of ${names.length}`), 'Compare all three'];

  useGSAP(
    () => {
      if (reduceMotion) return;

      // A card comes alive, once: its price rolls up like a counter and its features fade in.
      const alive = (ticket, vars) =>
        gsap
          .timeline(vars)
          .to(
            ticket.querySelectorAll('.odo__reel'),
            { yPercent: (n, el) => -el.dataset.d * 10, duration: 0.8, stagger: 0.07, ease: 'power3.out' },
            0
          )
          .to(ticket.querySelectorAll('.ticket__features li'), { opacity: 1, duration: 0.3, stagger: 0.05 }, 0);
      // Cards rise a little and grow to full size as they arrive; nothing tilts.
      const away = { y: 80, scale: 0.96, opacity: 0 };
      const here = { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out' };

      gsap
        .matchMedia(rootRef.current)
        .add({ hold: media.hold, wide: media.wide, narrow: '(max-width: 999px)' }, ({ conditions }) => {
          const tickets = gsap.utils.toArray('.ticket');

          if (conditions.hold) {
            // The held layout (sticky stage, compact cards, counter) lives in CSS under .is-held.
            const track = rootRef.current;
            track.classList.add('is-held');
            const headerH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'));
            const centre = i => (1 - i) * (tickets[1].offsetLeft - tickets[0].offsetLeft);
            const rolls = tickets.map(t => alive(t, { paused: true, delay: 0.2 }));
            const reel = track.querySelector('.pricing__reel');

            // Scrolling only picks which card is on (3: all three, side by side). The change plays in time from
            // wherever the cards are, so it can be turned round, and never stops half done with the scroll.
            let on = null;
            const show = (next, instant) => {
              on = next;
              tickets.forEach((t, i) => {
                const shown = on === 3 || on === i;
                gsap.to(t, {
                  ...(shown ? here : { ...away, y: i < on ? -80 : 80, duration: 0.3, ease: 'power3.out' }),
                  x: on === 3 ? 0 : centre(i),
                  delay: shown && on < 3 ? 0.12 : 0,
                  ...(instant && { duration: 0, delay: 0 }),
                  overwrite: true
                });
                // Only the cards on show take clicks: the hidden ones sit in the same spot.
                t.style.pointerEvents = shown ? '' : 'none';
                if (shown) rolls[i].play();
              });
              gsap.to(reel, {
                yPercent: -25 * Math.max(on, 0),
                duration: instant ? 0 : 0.3,
                ease: 'power3.out',
                overwrite: true
              });
            };
            // The first card arrives with the stage; the rest share the hold.
            const pick = self => {
              const hold = self.start + innerHeight * 0.6 - headerH();
              const p = (self.scroll() - hold) / (self.end - hold);
              return self.scroll() < self.start ? -1 : p < 0.21 ? 0 : p < 0.47 ? 1 : p < 0.76 ? 2 : 3;
            };
            const hold = ScrollTrigger.create({
              id: `${label.toLowerCase()}-hold`,
              trigger: track,
              start: 'top 60%',
              end: 'bottom bottom',
              onRefresh: self => show(pick(self), true),
              onUpdate: self => pick(self) !== on && show(pick(self))
            });

            // Tabbing into a card skips to the end of the scene, so the focused button is never on a hidden card.
            const row = track.querySelector('.tickets');
            const onFocus = () => {
              if (scrollY >= hold.end - 1) return;
              if (lenisRef.current) lenisRef.current.scrollTo(hold.end, { immediate: true, force: true });
              else window.scrollTo(0, hold.end);
            };
            row.addEventListener('focusin', onFocus);
            return () => {
              row.removeEventListener('focusin', onFocus);
              tickets.forEach(t => (t.style.pointerEvents = ''));
              track.classList.remove('is-held');
            };
          }

          // Free (shorter or narrower screens): each card rises in once as it reaches the screen, side by side ones in a
          // quick stagger. The slots are the triggers: they stay put while their cards rise. Opacity (not visibility)
          // keeps the buttons reachable by keyboard throughout.
          tickets.forEach((t, i) => {
            gsap.fromTo(t, away, {
              ...here,
              delay: conditions.wide ? i * 0.07 : 0,
              scrollTrigger: { trigger: t.closest('.ticket-slot'), start: 'top 88%' }
            });
            // It comes alive as its price enters the screen. The point comes from the layout (offsetTop): ScrollTrigger
            // measures with the card still lowered, so 'top bottom' would fire late and a visitor could stop on "€000".
            const price = t.querySelector('.ticket__price');
            const rest = () => {
              let y = 0;
              for (let el = price; el; el = el.offsetParent) y += el.offsetTop;
              return y - innerHeight;
            };
            alive(t, { scrollTrigger: { trigger: price, start: rest, once: true } });
          });
        });
    },
    { scope: rootRef }
  );

  return (
    <div ref={rootRef} className="pricing__track">
      <div className="pricing__stage">
        <div className="pricing__deck">
          <p className="pricing__count" aria-hidden="true" data-calm>
            <span className="pricing__reel">
              {count.map(c => (
                <span key={c}>{c}</span>
              ))}
            </span>
          </p>
          <div className="tickets">{children}</div>
        </div>
      </div>
    </div>
  );
}

import { useLenis } from 'lenis/react';
import { useRef } from 'react';
import { gsap, reduceMotion, useGSAP } from '../motion.js';

// Screens big enough to hold the stage and show each card on its own before all three together (hold), and the other
// desktop sizes, where the cards rise in instead (wide). Taller cards can pass bigger screens via the media prop.
const MEDIA = {
  hold: '(min-width: 1000px) and (min-height: 760px)',
  wide: '(min-width: 1000px) and (max-height: 759px)'
};

// The price-card scene shared by website pricing and online shops. On wide, tall screens the stage holds while each
// card takes the centre on its own, then all three spread into their columns to compare. Elsewhere the cards rise in
// as they arrive. Either way each card comes alive once: its price rolls up and its features fade in.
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

      // A card comes alive: its price rolls up like a counter and its features fade in. k stretches the timings.
      const alive = (tl, ticket, at, k = 1) =>
        tl
          .to(
            ticket.querySelectorAll('.odo__reel'),
            { yPercent: (n, el) => -el.dataset.d * 10, duration: 0.9 * k, stagger: 0.08 * k, ease: 'power2.out' },
            at
          )
          .to(
            ticket.querySelectorAll('.ticket__features li'),
            { opacity: 1, duration: 0.3 * k, stagger: 0.06 * k },
            at
          );
      // Cards rise a little and grow to full size as they arrive; nothing tilts.
      const away = { y: 80, scale: 0.96, opacity: 0 };
      const here = { y: 0, scale: 1, opacity: 1, ease: 'power2.out' };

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
            const tl = gsap.timeline({
              defaults: { ease: 'none' },
              scrollTrigger: {
                id: `${label.toLowerCase()}-hold`,
                trigger: rootRef.current,
                start: () => `top ${headerH()}px`,
                end: 'bottom bottom',
                scrub: 0.6,
                invalidateOnRefresh: true
              },
              // Only the cards on show take clicks: the hidden ones sit in the same spot.
              onUpdate: () =>
                tickets.forEach(t => (t.style.pointerEvents = gsap.getProperty(t, 'opacity') > 0.5 ? '' : 'none'))
            });
            tickets.forEach((t, i) => {
              const at = i * 1.5;
              tl.fromTo(t, { ...away, x: () => centre(i) }, { ...here, duration: 0.5 }, at);
              alive(tl, t, at + 0.3, 0.6);
              tl.to('.pricing__reel', { yPercent: -25 * i, duration: 0.2 }, at);
              // Each card steps aside for the next; after the last, all three come back together.
              if (i < 2) tl.to(t, { y: -80, scale: 0.96, opacity: 0, duration: 0.4, ease: 'power2.in' }, at + 1.2);
            });
            tl.to(tickets.slice(0, 2), { ...here, duration: 0.5 }, 4.4)
              .to(tickets, { x: 0, duration: 0.8, ease: 'power2.inOut' }, 4.4)
              .to('.pricing__reel', { yPercent: -75, duration: 0.2 }, 4.4)
              .to({}, { duration: 0.6 });

            // Tabbing into a card skips to the end of the scene, so the focused button is never on a hidden card.
            const row = rootRef.current.querySelector('.tickets');
            const onFocus = () => {
              const end = tl.scrollTrigger.end;
              if (scrollY >= end - 1) return;
              if (lenisRef.current) lenisRef.current.scrollTo(end, { immediate: true, force: true });
              else window.scrollTo(0, end);
            };
            row.addEventListener('focusin', onFocus);
            return () => {
              row.removeEventListener('focusin', onFocus);
              tickets.forEach(t => (t.style.pointerEvents = ''));
              track.classList.remove('is-held');
            };
          }

          // Free (shorter or narrower screens): the cards rise in and finish before the row is fully on screen, so from
          // then on they hold still. Opacity (not visibility) keeps their buttons reachable by keyboard throughout.
          if (conditions.wide)
            gsap.fromTo(tickets, away, {
              ...here,
              stagger: 0.15,
              scrollTrigger: { trigger: '.tickets', start: 'top 98%', end: 'top 45%', scrub: 0.6 }
            });
          // Stacked: each card rises in as it reaches the screen.
          else
            tickets.forEach(t =>
              gsap.fromTo(t, away, {
                ...here,
                scrollTrigger: { trigger: t, start: 'top 98%', end: 'top 70%', scrub: 0.6 }
              })
            );
          // Each card comes alive once as its price passes 85% of the screen. The point comes from the layout
          // (offsetTop): ScrollTrigger measures with the rise-in at its start, card still lowered, so 'top 85%'
          // fired about 90px late and a visitor could stop on "€000".
          tickets.forEach(t => {
            const price = t.querySelector('.ticket__price');
            const rest = () => {
              let y = 0;
              for (let el = price; el; el = el.offsetParent) y += el.offsetTop;
              return y - innerHeight * 0.85;
            };
            alive(gsap.timeline({ scrollTrigger: { trigger: price, start: rest, once: true } }), t, 0);
          });
        });
    },
    { scope: rootRef }
  );

  return (
    <div ref={rootRef} className="pricing__track">
      <div className="pricing__stage">
        <div className="pricing__deck">
          <p className="pricing__count" aria-hidden="true">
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

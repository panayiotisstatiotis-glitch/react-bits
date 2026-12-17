import { useLenis } from 'lenis/react';
import { useEffect, useRef } from 'react';
import { finePointer, gsap, reduceMotion, useGSAP } from '../motion.js';

// Screens big enough to hold the stage and show each card on its own before all three together (hold), and the other
// desktop sizes, where the cards deal in instead (wide). Taller cards can pass bigger screens via the media prop.
const MEDIA = {
  hold: '(min-width: 1000px) and (min-height: 760px)',
  wide: '(min-width: 1000px) and (max-height: 759px)'
};

// The price-card scene shared by website pricing and online shops. On wide, tall screens the stage holds while each
// card takes the centre on its own (its name huge behind it), then all three spread into their columns to compare.
// Elsewhere the cards deal in as they arrive. Either way each card comes alive once: the price rolls, the stamp lands,
// the features tick off and a sheen runs across it. Two outlined bands drift behind, and with a mouse the cards tilt
// toward the cursor.
// names: the cards' names, shown huge behind each one; label: the counter's word ("Plan 1 of 3"); bands: two lines of
// outlined text; media: { hold, wide } screen sizes (see MEDIA); children: the three .ticket cards, each in a
// .ticket-slot.
export default function PlanScene({ names, label, bands, media = MEDIA, children }) {
  const rootRef = useRef(null);
  const lenisRef = useRef(null);
  lenisRef.current = useLenis();
  const count = [...names.map((n, i) => `${label} ${i + 1} of ${names.length}`), 'Compare all three'];

  // The ticket's side notches sit on its perforation line, wherever the text above it puts that line.
  useEffect(() => {
    const tickets = [...rootRef.current.querySelectorAll('.ticket')];
    const place = () =>
      tickets.forEach(t => {
        const perf = t.querySelector('.ticket__perf');
        t.style.setProperty('--perf', `${perf.offsetTop + perf.offsetHeight / 2}px`);
      });
    place();
    const ro = new ResizeObserver(place);
    tickets.forEach(t => ro.observe(t));
    return () => ro.disconnect();
  }, []);

  useGSAP(
    () => {
      if (reduceMotion) return;

      // Two outlined bands drift behind the cards in opposite directions, at the speed you scroll.
      const across = { trigger: rootRef.current, start: 'top bottom', end: 'bottom top', scrub: true };
      gsap.to('.pricing__band--a span', { xPercent: -50, ease: 'none', scrollTrigger: across });
      gsap.fromTo('.pricing__band--b span', { xPercent: -50 }, { xPercent: 0, ease: 'none', scrollTrigger: across });

      // A card comes alive: its price rolls like a mechanical counter, the stamp lands, the tape unrolls, its features
      // tick off and a sheen runs across it. k stretches the timings.
      const alive = (tl, ticket, at, k = 1) => {
        tl.to(
          ticket.querySelectorAll('.odo__reel'),
          { yPercent: (n, el) => -el.dataset.d * 10, duration: 0.9 * k, stagger: 0.08 * k, ease: 'power2.out' },
          at
        )
          .to(
            ticket.querySelector('.ticket__stamp'),
            {
              autoAlpha: ticket.classList.contains('ticket--featured') ? 1 : 0.85,
              scale: 1,
              rotation: -12,
              duration: 0.3 * k,
              ease: 'back.out(2)'
            },
            at + 0.55 * k
          )
          .to(ticket.querySelectorAll('.ticket__features li'), { opacity: 1, duration: 0.3 * k, stagger: 0.06 * k }, at)
          .to(
            ticket.querySelectorAll('.ticket__features svg'),
            { scale: 1, duration: 0.25 * k, stagger: 0.06 * k, ease: 'back.out(3)' },
            at
          )
          .fromTo(
            ticket.querySelector('.ticket__sweep'),
            { xPercent: 0 },
            { xPercent: 200, duration: 0.8 * k },
            at + 0.3 * k
          );
        const tape = ticket.querySelector('.ticket__tape');
        if (tape) tl.fromTo(tape, { scaleX: 0 }, { scaleX: 1, duration: 0.5 * k }, at + 0.2 * k);
        return tl;
      };

      gsap
        .matchMedia(rootRef.current)
        .add({ hold: media.hold, wide: media.wide, narrow: '(max-width: 999px)' }, ({ conditions }) => {
          const tickets = gsap.utils.toArray('.ticket');

          if (conditions.hold) {
            // The held layout (sticky stage, compact cards, counter, names) lives in CSS under .is-held.
            const track = rootRef.current;
            track.classList.add('is-held');
            // Hold: the stage stays under the header while each card takes the centre on its own, its name huge behind
            // it, then all three come back and spread into their columns to compare.
            const solo = gsap.utils.toArray('.pricing__solo span');
            const headerH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'));
            const centre = i => (1 - i) * (tickets[1].offsetLeft - tickets[0].offsetLeft);
            const tl = gsap.timeline({
              defaults: { ease: 'none' },
              scrollTrigger: {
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
            const tilt = [-5, 4, -4];
            // The drifting bands step back while each card has the stage, and return for the comparison.
            tl.fromTo('.pricing__band', { opacity: 1 }, { opacity: 0, duration: 0.3 }, 0).to(
              '.pricing__band',
              { opacity: 1, duration: 0.5 },
              4.4
            );
            tickets.forEach((t, i) => {
              const at = i * 1.5;
              tl.fromTo(
                t,
                { x: () => centre(i), y: 160, rotation: tilt[i], scale: 0.92, opacity: 0 },
                { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'power2.out' },
                at
              ).fromTo(
                solo[i],
                { opacity: 0, scale: 0.9 },
                { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' },
                at
              );
              alive(tl, t, at + 0.3, 0.6);
              tl.to('.pricing__reel', { yPercent: -25 * i, duration: 0.2 }, at);
              tl.to(solo[i], { opacity: 0, scale: 1.08, duration: 0.4 }, at + 1.2);
              // Each card steps aside for the next; after the last, all three come back together.
              if (i < 2)
                tl.to(
                  t,
                  { y: -120, rotation: -tilt[i], scale: 0.92, opacity: 0, duration: 0.4, ease: 'power2.in' },
                  at + 1.2
                );
            });
            tl.to(
              tickets.slice(0, 2),
              { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'power2.out' },
              4.4
            )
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

          // Free (shorter or narrower screens): the cards deal in, rising with a tilt and settling one after another, and
          // finish before the row is fully on screen, so from then on they hold still. Opacity (not visibility) keeps
          // their buttons reachable by keyboard throughout.
          const tilt = [-6, 3, 6];
          const dealt = i => ({ y: 160, rotation: tilt[i], scale: 0.9, opacity: 0 });
          const settled = { y: 0, rotation: 0, scale: 1, opacity: 1, ease: 'power2.out' };
          if (conditions.wide)
            gsap.fromTo(
              tickets,
              { ...dealt(0), rotation: i => tilt[i] },
              {
                ...settled,
                stagger: 0.15,
                scrollTrigger: { trigger: '.tickets', start: 'top 98%', end: 'top 45%', scrub: 0.6 }
              }
            );
          // Stacked: each card deals in as it reaches the screen.
          else
            tickets.forEach((t, i) =>
              gsap.fromTo(t, dealt(i), {
                ...settled,
                scrollTrigger: { trigger: t, start: 'top 98%', end: 'top 70%', scrub: 0.6 }
              })
            );
          // Each card comes alive once as it scrolls into view.
          tickets.forEach(t =>
            alive(
              gsap.timeline({
                scrollTrigger: { trigger: t.querySelector('.ticket__price'), start: 'top 85%', once: true }
              }),
              t,
              0
            )
          );
        });

      // With a mouse, each ticket tilts toward the cursor like a card held in the hand.
      if (!finePointer) return;
      gsap.utils.toArray('.ticket').forEach(ticket => {
        const rx = gsap.quickTo(ticket, 'rotationX', { duration: 0.6, ease: 'power3' });
        const ry = gsap.quickTo(ticket, 'rotationY', { duration: 0.6, ease: 'power3' });
        ticket.addEventListener('pointermove', e => {
          const r = ticket.getBoundingClientRect();
          rx(((e.clientY - r.top) / r.height - 0.5) * -10);
          ry(((e.clientX - r.left) / r.width - 0.5) * 12);
        });
        ticket.addEventListener('pointerleave', () => {
          rx(0);
          ry(0);
        });
      });
    },
    { scope: rootRef }
  );

  return (
    <div ref={rootRef} className="pricing__track">
      <div className="pricing__stage">
        <div className="pricing__deck">
          <p className="pricing__solo" aria-hidden="true">
            {names.map(name => (
              <span key={name}>{name}</span>
            ))}
          </p>
          <p className="pricing__count mono" aria-hidden="true">
            <span className="pricing__reel">
              {count.map(c => (
                <span key={c}>{c}</span>
              ))}
            </span>
          </p>
          <p className="pricing__band pricing__band--a" aria-hidden="true">
            <span>{bands[0]}</span>
          </p>
          <p className="pricing__band pricing__band--b" aria-hidden="true">
            <span>{bands[1]}</span>
          </p>
          <div className="tickets">{children}</div>
        </div>
      </div>
    </div>
  );
}

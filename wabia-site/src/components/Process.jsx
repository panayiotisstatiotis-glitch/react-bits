import { useRef } from 'react';
import { gsap, reduceMotion, riseTitle, useGSAP } from '../motion.js';
import { Van } from './icons.jsx';

const STEPS = [
  {
    title: 'Enquiry',
    time: 'Day 1',
    text: 'Send the quote form. We reply within one working day with a few questions about your business.'
  },
  {
    title: 'Fixed quote',
    time: 'Days 2–3',
    text: 'A short call or a few messages, wherever you are, to agree the pages, wording and photos. Then a fixed price in writing. Nothing starts until you approve it.'
  },
  {
    title: 'Design & build',
    time: 'Weeks 1–2',
    text: 'You check the design on your own phone and tell us what to change. Then we build it, fast and mobile-first.'
  },
  {
    title: 'Launch',
    time: 'Launch day',
    text: 'We connect your domain, test every call and quote button, and go live. Your site is ready to share.'
  }
];

export default function Process() {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      if (reduceMotion) return;
      // The light sheet grows to full width as it arrives. It starts just wider than the content (8px past the text on
      // each side), so the section's dark text never shows on the black page.
      const sheet = rootRef.current.querySelector('.process__sheet');
      const head = rootRef.current.querySelector('.process__head');
      gsap.fromTo(
        sheet,
        {
          scale: () => 1 - (2 * Math.max(head.getBoundingClientRect().left - 8, 0)) / sheet.offsetWidth,
          borderRadius: 72
        },
        {
          scale: 1,
          borderRadius: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: rootRef.current,
            start: 'top bottom',
            end: 'top 15%',
            scrub: true,
            invalidateOnRefresh: true
          }
        }
      );
      riseTitle('.process__title', 'top 80%');

      // Wide: the stage holds while the strip brings each step to the centre, where it lights up; the van waits there,
      // wheels turning as the road rolls under it, and the blue light (Beam) is the road it has driven. Narrow: the
      // cards rise in as they arrive and the van rides down the line with the light. Start states live in CSS.
      gsap
        .matchMedia(rootRef.current)
        .add({ wide: '(min-width: 1000px)', narrow: '(max-width: 999px)' }, ({ conditions }) => {
          const steps = gsap.utils.toArray('.tl__step');
          const cards = steps.map(s => s.querySelector('.tl__card'));
          const ticks = steps.map(s => s.querySelector('.tick path'));
          const pins = steps.map(s => s.querySelector('.tl__pin'));
          const last = steps.length - 1;
          const blue = getComputedStyle(rootRef.current).getPropertyValue('--accent').trim();
          // A step is reached: its tick draws and its dot turns blue.
          const reach = (tl, i, at, d) =>
            tl
              .to(ticks[i], { strokeDashoffset: 0, duration: d }, at)
              .to(pins[i], { backgroundColor: blue, duration: d }, at);

          if (conditions.wide) {
            const strip = rootRef.current.querySelector('.pboard__strip');
            const days = rootRef.current.querySelector('.pboard__days');
            const step = () => steps[1].offsetLeft - steps[0].offsetLeft;
            const tl = gsap.timeline({
              defaults: { ease: 'none' },
              scrollTrigger: {
                id: 'process',
                trigger: '.process__track',
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.6,
                invalidateOnRefresh: true
              }
            });
            reach(tl, 0, 0.1, 0.15);
            for (let i = 1; i <= last; i++) {
              const at = i - 0.55;
              tl.to(strip, { x: () => -step() * i, duration: 0.55, ease: 'power2.inOut' }, at)
                // SVG groups turn about their top-left by default; spin each wheel about its own hub.
                .to(
                  '.van__wheel',
                  { rotation: 540 * i, transformOrigin: '50% 50%', duration: 0.55, ease: 'power2.inOut' },
                  at
                )
                .to('.van', { y: -1.5, duration: 0.07, yoyo: true, repeat: 5 }, at + 0.1)
                .to(cards[i - 1], { opacity: 0.4, duration: 0.3 }, at)
                .to(cards[i], { opacity: 1, duration: 0.3 }, at + 0.25)
                .to(days, { yPercent: (-100 / STEPS.length) * i, duration: 0.15, ease: 'power2.out' }, at + 0.45);
              reach(tl, i, at + 0.45, 0.15);
            }
            tl.to({}, { duration: 0.4 });
            return;
          }

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: { trigger: '.tl', start: 'top 70%', end: 'bottom 75%', scrub: 0.5 }
          });
          // The van rides down the line, its middle on the light's tip (two-thirds down the screen), lagging like it.
          const road = rootRef.current.querySelector('.tl__steps');
          const ride = { trigger: road, start: 'top 66%', end: 'bottom 66%', scrub: 0.5, invalidateOnRefresh: true };
          gsap.to('.pboard__van', { y: () => road.offsetHeight, ease: 'none', scrollTrigger: ride });
          // Wheels roll their circumference (about 39px) per 39px of road.
          gsap.to('.van__wheel', {
            rotation: () => (road.offsetHeight / 39) * 360,
            transformOrigin: '50% 50%',
            ease: 'none',
            scrollTrigger: { ...ride }
          });
          steps.forEach((s, i) => {
            reach(tl, i, Math.max(0, i / last - 0.02), 0.06);
            gsap.to(cards[i], {
              opacity: 1,
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: s, start: 'top 95%', end: 'top 70%', scrub: 0.4 }
            });
          });
        });
    },
    { scope: rootRef }
  );

  return (
    <section id="process" ref={rootRef} className="process section" tabIndex={-1} aria-labelledby="process-title">
      <div className="process__track">
        <div className="process__stage">
          <div className="process__sheet" aria-hidden="true" />
          <svg className="beam-layer beam-layer--light beam-layer--sheet" aria-hidden="true" />
          <div className="wrap process__inner">
            <div className="process__head">
              <p className="eyebrow">Process</p>
              <h2 id="process-title" className="process__title">
                From enquiry to launch
              </h2>
              <p className="section-lede" data-reveal>
                Four steps, one fixed price, and you always know what happens next.
              </p>
            </div>
            <div className="tl pboard">
              <div className="pboard__van" aria-hidden="true">
                <p className="pboard__day">
                  <span className="pboard__days">
                    {STEPS.map(({ time }) => (
                      <span key={time}>{time}</span>
                    ))}
                  </span>
                </p>
                <Van className="van" />
              </div>
              <div className="pboard__strip">
                <ol className="tl__steps">
                  {STEPS.map(({ title, time, text }, i) => (
                    <li key={title} className="tl__step">
                      <span className="tl__pin" aria-hidden="true" />
                      <div className="tl__card">
                        <span className="tick" aria-hidden="true">
                          <svg viewBox="0 0 24 24">
                            <path d="m5 12.5 4.2 4.2L19 7" pathLength="1" />
                          </svg>
                        </span>
                        <p className="tl__time">
                          Step 0{i + 1} · {time}
                        </p>
                        <h3 className="tl__title">{title}</h3>
                        <p className="tl__text">{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

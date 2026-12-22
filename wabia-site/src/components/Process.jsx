import { useLenis } from 'lenis/react';
import { useEffect, useRef } from 'react';
import { focusFrom, focusIn, gsap, riseTitle, ScrollTrigger, useGSAP, useHeld, wide } from '../motion.js';
import { flickTo, paddle, ribbon, ride, settle, SIN } from '../river.js';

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

const LAST = STEPS.length - 1;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
// A third of a scroll goes by near each card before the kayak moves on, and back: how far from a step (-0.5 to 0.5) it is.
const pace = u => Math.sign(u) * (0.25 * Math.abs(u) + 1.5 * u * u);
const paceBack = v => (Math.sign(v) * (Math.sqrt(0.0625 + 6 * Math.abs(v)) - 0.25)) / 3;

// Wide screens hold the stage, so the tallest card has to fit under the heading and the river. Narrow ones scroll by.
const fits = section => {
  if (!wide()) return true;
  const [stage, board, first] = ['.process__stage', '.pboard', '.tl__step'].map(s => section.querySelector(s));
  const tallest = Math.max(...[...section.querySelectorAll('.tl__card')].map(card => card.offsetHeight));
  return board.offsetTop + first.offsetTop + tallest + 12 <= stage.clientHeight;
};

export default function Process() {
  const rootRef = useRef(null);
  const held = useHeld(rootRef, fits);
  const lenis = useLenis();
  const lenisRef = useRef(null);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const $ = s => root.querySelector(s);
      const wideScreen = matchMedia('(min-width: 1000px)');
      const [stage, board, strip, list, days] = [
        'process__stage',
        'pboard',
        'pboard__strip',
        'tl__steps',
        'pboard__days'
      ].map(c => $(`.${c}`));
      const steps = [...root.querySelectorAll('.tl__step')];
      const cards = [...root.querySelectorAll('.tl__card')];

      // The course: along above each card, and down a waterfall to the next: between the cards on wide screens, beside
      // each card (the cards take sides) on narrow ones. Measured from the cards, wherever the layout puts them.
      let step = [1, 1]; // from one card to the next, px
      let levels = [0]; // how far down the list each run is
      const camera = p => {
        // The view keeps level with the kayak sideways, and follows it down while it goes over.
        const k = Math.floor(clamp(p, 0, LAST - 1e-6));
        const t = clamp((p - k - 0.22) / 0.56, 0, 1);
        return [p * step[0], (k + t * t * t * (t * (6 * t - 15) + 10)) * step[1]];
      };
      let view = [0, 0];
      const measure = () => {
        const W = root.clientWidth;
        const pinned = wideScreen.matches && held;
        const at = steps.map((el, i) => {
          const l = el.offsetLeft + cards[i].offsetLeft;
          const t = el.offsetTop + cards[i].offsetTop;
          return { l, t, r: l + cards[i].offsetWidth };
        });
        const box = list.getBoundingClientRect();
        const [left, top] = [box.left + view[0], box.top + view[1]];
        const area = stage.getBoundingClientRect();
        const room = at[0].t; // what the layout leaves above each card for the river
        step = pinned ? [at[1].l - at[0].l, at[1].t - at[0].t] : [1, 0];
        const run = (0.36 * room) / SIN;
        const turn = 0.6 * run; // how far down the page the river goes as it comes off a run
        levels = at.map(({ t }) => t - 0.46 * room);

        let falls; // where the water comes in, then where it goes down after each step
        if (pinned) {
          const gap = at[1].l - at[0].r;
          ride.fall = 0.38 * gap;
          falls = [at[0].l - gap / 2, ...at.map(({ r }) => r + gap / 2)];
        } else if (wideScreen.matches) {
          // One row of cards: along above them all, in at the left and out at the right.
          ride.fall = 90;
          levels = [levels[0]];
          falls = [W / 4 - left, (3 * W) / 4 - left];
        } else {
          const beside = at.map(({ l, r }, i) => (i % 2 ? [-left, l] : [r, W - left]));
          ride.fall = Math.min(...beside.map(([a, b]) => 0.36 * (b - a)), 90);
          falls = [beside[1], ...beside].map(([a, b]) => (a + b) / 2);
        }
        const end = area.bottom - top + (pinned ? LAST * step[1] : 0);
        ride.course = ribbon(
          falls.map((x, i) => ({
            x,
            top: i ? levels[i - 1] + turn : area.top - top,
            bottom: i < levels.length ? levels[i] - turn : end
          })),
          { fall: ride.fall, run, bend: Math.min(1.1 * run, 0.9 * ride.fall + 20) }
        );
        ride.ends = [left + falls[0], left + falls.at(-1) - (pinned ? LAST * step[0] : 0)];
        ride.length = clamp(1.25 * room, 84, 168);
        ride.on = list;
        ride.stage = stage;
      };
      measure();

      // Laid out in the page: the river runs by the cards, and the kayak rests by the first.
      if (!held) {
        ride.p = 0;
        addEventListener('resize', measure);
        document.fonts.ready.then(measure);
        return () => removeEventListener('resize', measure);
      }

      // The light sheet grows to full width as it arrives. It starts just wider than the content (8px past the text on
      // each side), so the section's dark text never shows on the black page.
      const sheet = $('.process__sheet');
      const head = $('.process__head');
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
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'top 15%', scrub: true, invalidateOnRefresh: true }
        }
      );
      riseTitle('.process__title', 'top 80%');

      // The scroll says where the kayak should be; it gets there in its own time, and never stops on the way down a
      // waterfall. Reaching a card lights it, ticks it off and turns the day counter: all of it finishes by itself,
      // wherever the scroll stops.
      let p = 0;
      let speed = 0; // steps a second
      let want = 0;
      let now = -1;
      let drag = null;
      const clear = () => (0.42 * ride.length) / 110; // seconds of water between it and a fall
      const show = () => {
        ride.p = p;
        if (wideScreen.matches) {
          view = camera(p);
          strip.style.transform = `translate3d(${-view[0].toFixed(2)}px, ${-view[1].toFixed(2)}px, 0)`;
        }
        const i = clamp(Math.round(p), 0, LAST);
        const past = p - 0.4; // a card leaves as the kayak comes to the edge, before it would reach the heading
        if (i === now && steps[i].classList.contains('is-past') === i < past) return;
        now = i;
        steps.forEach((el, k) => {
          el.classList.toggle('is-past', k < past);
          el.classList.toggle('is-reached', k <= i);
          el.classList.toggle('is-now', k === i);
        });
        days.style.transform = `translateY(${(-100 / STEPS.length) * i}%)`;
      };
      const follow = (_, ms) => {
        if (drag?.on) return;
        const to = settle(ride.course, want, clear());
        if (p === to && !speed) return;
        // Below 1000px the page goes by, so it must not fall far behind.
        ({ p, speed } = paddle(ride.course, { p, speed }, to, Math.min(ms / 1000, 0.05), wideScreen.matches ? 1 : 0.4));
        if (Math.abs(p - to) < 2e-4 && Math.abs(speed) < 2e-3) {
          p = to;
          speed = 0;
        }
        show();
      };

      const mm = gsap.matchMedia(root);
      let track; // the scroll that drives it
      const seek = () => {
        if (!track) return;
        if (wideScreen.matches) {
          const s = clamp(track.progress * (LAST + 0.5) - 0.25, 0, LAST);
          want = Math.round(s) + pace(s - Math.round(s));
          return;
        }
        const y = levels[0] + track.progress * (levels[LAST] - levels[0]);
        let k = 0;
        while (k < LAST - 1 && levels[k + 1] < y) k++;
        want = k + clamp((y - levels[k]) / (levels[k + 1] - levels[k]), 0, 1);
      };
      mm.add('(min-width: 1000px)', () => {
        track = ScrollTrigger.create({
          id: 'process',
          trigger: '.process__track',
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: seek
        });

        // Pull the river sideways, with a mouse or a finger, and the kayak rides along: the strip stays under the finger,
        // a flick carries on to the next step, and the page's scroll keeps up so the two never disagree.
        const scrollFor = s => track.start + ((s + 0.25) / (LAST + 0.5)) * (track.end - track.start);
        const down = e => {
          // Text in the cards can still be selected with a mouse.
          if (drag || e.button || (e.pointerType === 'mouse' && e.target.closest('.tl__card'))) return;
          drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: p, on: false, path: [] };
        };
        const move = e => {
          if (e.pointerId !== drag?.id) return;
          const dx = e.clientX - drag.x;
          if (!drag.on) {
            if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
            Object.assign(drag, { on: true, x: e.clientX, from: p });
            board.setPointerCapture(e.pointerId);
            board.classList.add('is-pulled');
            return;
          }
          drag.path = [...drag.path.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
          const to = drag.from - dx / step[0];
          const over = to - clamp(to, 0, LAST);
          p = to - over + over / (1 + 3 * Math.abs(over)); // past either end it gives, less and less
          speed = 0;
          want = clamp(p, 0, LAST);
          const near = Math.round(want);
          lenisRef.current?.scrollTo(scrollFor(near + paceBack(want - near)), { immediate: true, force: true });
          show();
        };
        const up = e => {
          if (e.pointerId !== drag?.id) return;
          const { on, path, from } = drag;
          drag = null;
          if (!on) return;
          board.classList.remove('is-pulled');
          const [a, b] = [path[0], path.at(-1)];
          const v = path.length > 1 && e.timeStamp - b[0] < 60 ? (b[1] - a[1]) / Math.max(b[0] - a[0], 8) : 0; // px a ms
          // Any quick flick is a step on, however short, as phones page. Let go gently, it goes to the nearest.
          const to = flickTo(from, p, Math.abs(v) > 0.3 ? -Math.sign(v) : 0, LAST);
          speed = clamp((-v * 1000) / step[0], -4, 4);
          want = to;
          lenisRef.current?.scrollTo(scrollFor(to), { immediate: true, force: true });
        };
        const listeners = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
        for (const [type, f] of Object.entries(listeners)) board.addEventListener(type, f);
        return () => {
          for (const [type, f] of Object.entries(listeners)) board.removeEventListener(type, f);
          strip.style.transform = '';
          view = [0, 0];
          drag = null;
          now = -1;
        };
      });
      mm.add('(max-width: 999px)', () => {
        // The kayak stays near a line three fifths of the way down the screen as the page goes by.
        track = ScrollTrigger.create({
          id: 'process',
          trigger: list,
          start: () => `${levels[0]}px 60%`,
          end: () => `${levels[LAST]}px 60%`,
          onUpdate: seek
        });
        // Each card comes into focus once, as it arrives.
        gsap.set(cards, focusFrom());
        ScrollTrigger.batch(cards, {
          start: 'top 88%',
          once: true,
          onEnter: batch => focusIn(batch, { stagger: 0.06 })
        });
      });

      // After a resize it is simply where it belongs.
      const place = () => {
        measure();
        seek();
        p = settle(ride.course, want, clear());
        speed = 0;
        show();
      };
      place();
      ScrollTrigger.addEventListener('refresh', place);
      gsap.ticker.add(follow);
      return () => {
        ScrollTrigger.removeEventListener('refresh', place);
        gsap.ticker.remove(follow);
        mm.revert();
      };
    },
    { scope: rootRef, dependencies: [held], revertOnUpdate: true }
  );

  return (
    <section id="process" ref={rootRef} className="process section" tabIndex={-1} aria-labelledby="process-title">
      <div className="process__sheet" aria-hidden="true" />
      <div className="process__track">
        <div className="process__stage">
          <div className="wrap process__inner">
            <div className="process__head" data-calm>
              <p className="eyebrow">Process</p>
              <h2 id="process-title" className="process__title">
                From enquiry to launch
              </h2>
              <p className="section-lede" data-reveal>
                Four steps, one fixed price, and you always know what happens next.
              </p>
            </div>
            <div className="tl pboard">
              <p className="pboard__day" aria-hidden="true">
                <span className="pboard__days">
                  {STEPS.map(({ time }) => (
                    <span key={time}>{time}</span>
                  ))}
                </span>
              </p>
              <div className="pboard__strip">
                <ol className="tl__steps">
                  {STEPS.map(({ title, time, text }, i) => (
                    <li key={title} className="tl__step" style={{ '--i': i }}>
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

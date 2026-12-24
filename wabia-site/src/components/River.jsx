import { useRef } from 'react';
import { gsap, intro, reduceMotion, ScrollTrigger, useGSAP } from '../motion.js';
import { pacer, reachFor, ride, rideAt, rows, stance, terraces } from '../river.js';
import { createRiver } from '../riverGL.js';

// The home page's river: half the window wide, it runs sideways, goes over a waterfall and runs back, all the way down
// the page, and never stops flowing. Behind each key element (the phones, the search card, the picked plans, the last
// button) it narrows to fit and opens out again. In the Process section it goes from card to card and carries the kayak.
// It lies under the page: letters, phones and cards sit on it, and it never takes a tap. Where there is text
// (data-calm) the water is dark and quiet. The light panels lie under the river (z-index -2), which turns light over
// them. The shapes: river.js. The drawing: riverGL.js.
// The canvas is part of the page, one screen and a bit tall, and moved along as it scrolls: a phone scrolls the page
// before its script hears of it, and this way the river scrolls with it.

const MARGIN = 96; // that bit, px above and below the screen (styles.css .river)
const STEP = 8; // px down the page between the river's sections

const clamp01 = v => Math.min(Math.max(v, 0), 1);

// How visible el is: its opacity times its ancestors'.
function opacityOf(el) {
  let o = 1;
  for (let e = el; e && e !== document.body && o > 0.01; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none') return 0;
    o *= +cs.opacity;
  }
  return o > 0.01 ? o : 0;
}

// Every block of text in the data-calm parts of the page, how far its letters stay inside its box, and how calm the
// water has to be under it: big letters stay readable over livelier water.
function textBlocks() {
  const blocks = new Map();
  const range = document.createRange();
  for (const part of document.querySelectorAll('[data-calm]')) {
    const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const block = texts.currentNode.parentElement.closest('h1, h2, h3, h4, p, dt, dd, a, [data-calm]');
      if (!texts.currentNode.data.trim() || block.closest('.btn--accent, .sr-only')) continue;
      range.selectNodeContents(texts.currentNode);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      const b = blocks.get(block) ?? { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
      blocks.set(block, {
        l: Math.min(b.l, r.left),
        t: Math.min(b.t, r.top),
        r: Math.max(b.r, r.right),
        b: Math.max(b.b, r.bottom)
      });
    }
  }
  return [...blocks].map(([el, t]) => {
    const r = el.getBoundingClientRect();
    const need = parseFloat(getComputedStyle(el).fontSize) < 40 ? 1 : 0.8;
    const full = el.offsetWidth / r.width; // it may be shrunk right now, with the hero's page
    return { el, need, inset: [t.l - r.left, t.t - r.top, r.right - t.r, r.bottom - t.b].map(d => d * full) };
  });
}

export default function River() {
  const root = useRef(null);

  useGSAP(
    () => {
      const canvas = root.current.querySelector('canvas');
      const $ = s => document.querySelector(s);
      const light = $('.hero__light');
      const dark = $('.hero__dark');
      const sheet = $('.process__sheet');
      const day = $('.pboard__day');
      const words = $('.process__head');
      // The key elements (the three phones in Work take turns in one place).
      const keys = [
        '.hero__phone',
        '.search',
        '.concept__device .phone',
        '#pricing .ticket--featured',
        '#shops .shop--popular',
        '.footer__cta .btn'
      ].map(q => [...document.querySelectorAll(q)]);

      let river = createRiver(canvas);
      const lost = e => {
        e.preventDefault(); // so that it can come back
        river = null;
      };
      const back = () => {
        river = createRiver(canvas);
        rebuild();
      };
      canvas.addEventListener('webglcontextlost', lost);
      canvas.addEventListener('webglcontextrestored', back);

      // Everything that only changes with the layout.
      let plan = null;
      let sharp = 1; // less while the device cannot keep up; 0: no river for now
      const resize = () => {
        const { w, h } = plan;
        // Sharp, up to about two million points: more would cost a big screen more than it shows.
        river?.size(w, h, sharp * Math.min(devicePixelRatio, w < 1000 ? 1.75 : 2, Math.sqrt(2.2e6 / (w * h))));
      };
      const rebuild = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const vh = h - 2 * MARGIN; // the tallest the screen gets: a phone's toolbars must not reshape the river
        const wide = w >= 1000;
        const bank = wide ? 70 : 34;
        const page = $('#process').getBoundingClientRect();
        const [from, to] = [page.top + scrollY, page.bottom + scrollY];
        const above = terraces(w, vh, { edge: from });
        const below = terraces(w, vh, { first: to, right: ride.ends[1] > w / 2 });
        // At the Process section's edges the page's river is as wide as the kayak's and meets it.
        const gate = (y, cx) => ({ top: y, bottom: y, cx, half: ride.fall / 0.9, s: 1, reach: 0.5 * vh });
        plan = {
          w,
          h,
          vh,
          bank,
          from,
          to,
          above,
          below,
          gates: [gate(from, ride.ends[0]), gate(to, ride.ends[1])],
          feather: wide ? 100 : 50,
          texts: textBlocks(),
          pool: Math.min(0.46 * above.run, 170)
        };
        resize();
        since = performance.now();
        frame();
      };

      // After the opening ring lands, the river pours down the screen from the top (pour 0 → 1).
      const pour = { v: intro.plays ? 0 : 1 };
      let panels = [];
      let rings = []; // where the water was touched: page x and y, when
      let pose = 0; // where the text was and how visible, summed up
      const kayak = { x: 0, y: 0, phase: 0.6, speed: 0, landed: -9, drop: 0, day: '' };

      // Reads where everything is, then moves the canvas and lays the river out again.
      const lay = () => {
        const { w, h, vh, bank, from, to, above, below, gates, feather, texts, pool } = plan;
        const top = Math.round(scrollY) - MARGIN;
        const off = scrollY - top; // from the window to the canvas
        const box = r => [r.left, r.top + off, r.right, r.bottom + off];
        const near = r => r.width > 0 && r.bottom > -MARGIN && r.top < innerHeight + MARGIN;

        // The river fits behind each key element where it rests in the layout, wherever it is still arriving from.
        const cs = getComputedStyle(dark);
        const [z, cx, cy] = ['--z', '--cx', '--cy'].map(v => parseFloat(cs.getPropertyValue(v)) || 0);
        const gorges = [...gates];
        for (const els of keys) {
          for (const e of els) {
            const r = e.getBoundingClientRect();
            const on = r.width > 0 && r.top < 0.8 * innerHeight && r.bottom > 0 && opacityOf(e) > 0.5;
            if (on !== e.classList.contains('is-lit')) e.classList.toggle('is-lit', on);
          }
          // Things that take turns in one place count once.
          let last = -1;
          for (const el of els) {
            if (!el.offsetWidth) continue;
            let [left, top] = [0, 0];
            for (let e = el; e; e = e.offsetParent) [left, top] = [left + e.offsetLeft, top + e.offsetTop];
            if (top === last) continue;
            last = top;
            const [mid, bottom] = [left + el.offsetWidth / 2, top + el.offsetHeight];
            // It lets go as it nears an edge of the Process section, or the river would have to dash across to be there.
            const room = Math.min(...[from, to].map(y => Math.abs(y - (y > top ? bottom : top))));
            // Into the hero's phone it narrows as the page shrinks into it.
            const s = Math.min(1, room / (0.4 * vh)) * (el.matches('.hero__phone') ? z : 1);
            if (s < 0.01) continue;
            // How far the river has to swing over to it: from the side it would be on there.
            const pull = Math.max(Math.abs(mid - w / 4), Math.abs(mid - (3 * w) / 4));
            gorges.push({ top, bottom, cx: mid, half: el.offsetWidth / 2, s, reach: reachFor(pull, vh) });
          }
        }
        if (!sharp || !river?.ready()) return;

        // The panels under the river: the hero's light page, the dark screen shrinking into the phone, the Process sheet.
        const hero = light.getBoundingClientRect();
        const [l, t, r, b] = box(hero);
        const sh = sheet.getBoundingClientRect();
        panels = [
          { box: [l, t, r, b], show: near(hero) ? opacityOf(light) : 0, round: 0 },
          { box: [l + z * cx, t + z * cy, r - z * cx, b - z * cy], show: 1, round: 38 * z },
          {
            box: box(sh),
            show: 1,
            round: (parseFloat(getComputedStyle(sheet).borderTopLeftRadius) || 0) * (sh.width / sheet.offsetWidth)
          }
        ];

        // Text on the water, as visible as it is now.
        const quiet = [];
        for (const { el, need, inset } of texts) {
          const q = el.getBoundingClientRect();
          if (!near(q)) continue;
          const s = need * opacityOf(el);
          if (!s) continue;
          const [l, t, r, b] = inset.map(d => (d * q.width) / el.offsetWidth); // the hero's page shrinks
          quiet.push({ l: q.left + l, t: q.top + t + off, r: q.right - r, b: q.bottom - b + off, s });
        }
        // While text is still arriving, there is more to lay out.
        const now = quiet.reduce((sum, { l, t, r, b, s }) => sum + l + t + r + b + s, 0);
        if (Math.abs(now - pose) > 0.5) since = performance.now();
        pose = now;
        const calm = (x, y) => {
          let c = 0;
          for (const { l, t, r, b, s } of quiet) {
            const dx = Math.max(l - x, x - r, 0) / feather;
            const dy = Math.max(t - y, y - b, 0) / feather;
            if (dx > 1.2 || dy > 1.2) continue;
            const k = clamp01(1.2 - Math.hypot(dx, dy));
            c = Math.max(c, s * k * k * (3 - 2 * k));
          }
          return c;
        };

        const stretch = (part, y0, y1) => {
          const [a, z1] = [Math.max(y0, top - 2 * bank), Math.min(y1, top + h + 2 * bank)];
          if (a >= z1) return [];
          return [
            {
              sections: rows(part, a, z1, STEP, gorges),
              shift: [0, -top],
              wide: w / 4,
              pool,
              clip: [y0 - top, y1 - top]
            }
          ];
        };
        const on = ride.on.getBoundingClientRect();
        const stage = box(ride.stage.getBoundingClientRect());
        ride.shift = [on.left, on.top + off];
        river.mesh(
          [
            ...stretch(above, -MARGIN, from),
            {
              sections: ride.course.sections,
              shift: ride.shift,
              wide: ride.fall,
              pool: 1.2 * ride.fall,
              clip: [stage[1], stage[3]]
            },
            ...stretch(below, to, document.documentElement.scrollHeight)
          ],
          bank,
          calm
        );
        canvas.style.transform = `translate3d(0, ${top}px, 0)`;
        plan.top = top;
      };

      // The kayak now: where the course has it, how it lies and what the paddler is doing.
      const afloat = (time, dt) => {
        const { x, y, fx, fy, drop } = rideAt(ride.course, ride.p);
        const gone = Math.hypot(x - kayak.x, y - kayak.y);
        const way = Math.sign((x - kayak.x) * fx + (y - kayak.y) * fy) || 1;
        const speed = dt > 0 && gone < 400 ? gone / dt : 0;
        kayak.speed += (speed - kayak.speed) * Math.min(1, 6 * dt);
        kayak.phase += way * dt * (1.2 + Math.min(kayak.speed / 50, 7)); // slow strokes hold it in the current
        if (kayak.drop > 0.5 && drop <= 0.5 && way > 0) kayak.landed = time;
        Object.assign(kayak, { x, y, drop });
        const rock = reduceMotion ? 0 : 1;
        const heave = rock * (1 - drop) * 1.4 * Math.sin(1.5 * time);
        const roll =
          rock * (0.05 * Math.sin(1.9 * time) + 0.035 * Math.sin(3.1 * time + 1)) - 0.06 * Math.cos(kayak.phase);
        return {
          at: [x + ride.shift[0], y + ride.shift[1] + heave],
          length: ride.length,
          ...stance({ fx, fy, drop }, roll),
          phase: kayak.phase,
          drop,
          speed: Math.min(0.35 + kayak.speed / 400, 1),
          splash: time - kayak.landed
        };
      };

      // The river is laid out again only while something moves it (the scroll, the opening's pour, the kayak, the
      // window, text or key elements arriving) and for 3 s after. Then only the water moves.
      let still = '';
      let since = 0;
      let laid = false;
      let painted = 0;
      let ticked = 0;
      let begun = 0;
      const pace = pacer();
      let clock = 0;
      const frame = () => {
        if (!plan) return;
        const now = performance.now();
        const gap = now - ticked;
        ticked = now;
        // A device that cannot keep up gets a softer river rather than a slower page, or for a while none. 30 pictures a
        // second are enough on a phone: to save its battery an iPhone may allow no more. The first second is slow anywhere.
        const can = begun && now - begun > 1000 ? pace(gap, plan.w < 1000 ? 36 : 24) : 1;
        if (can !== sharp) {
          sharp = can;
          canvas.style.visibility = sharp ? '' : 'hidden';
          if (sharp) resize();
          else day.style.opacity = 0;
          laid = false; // so that it is drawn again at once
        }
        const moving = `${pour.v} ${scrollY} ${innerWidth} ${innerHeight} ${ride.p}`;
        const drawable = !!sharp && !!river?.ready();
        // After a freeze too: words may have arrived meanwhile.
        if (moving !== still || gap > 1000 || (drawable && !laid)) {
          still = moving;
          since = now;
        }
        const lively = now - since < 3000;
        const busy = now - since < 300;
        if (lively) {
          lay();
          laid = drawable;
        }
        if (!drawable || !laid || !pour.v || (reduceMotion && !busy)) return;
        // On a phone the water moves 30 times a second while nothing else does: half the work, and it looks the same.
        rings = rings.filter(r => now - r[2] < 1600);
        if (!busy && !rings.length && now - painted < (plan.w < 1000 ? 30 : 14)) return;
        const dt = Math.min((now - painted) / 1000, 0.1);
        painted = now;
        clock += dt;
        begun ||= now;
        const time = reduceMotion ? 40 : 40 + clock;
        const on = ride.stage.getBoundingClientRect();
        const afloatNow = on.bottom > -MARGIN && on.top < innerHeight + MARGIN ? afloat(time, dt) : null;
        river.paint({
          time,
          bank: plan.bank,
          front: pour.v < 1 ? MARGIN + pour.v * (innerHeight + 200) : 1e9,
          panels,
          rings: rings.map(([x, y, t]) => [x, y - plan.top, (now - t) / 1000]),
          kayak: afloatNow
        });
        // The day counter rides above the kayak, and is out of the way while it goes over a fall or up to the heading.
        if (!afloatNow || !day.offsetParent) return;
        const board = day.offsetParent.getBoundingClientRect();
        const [x, y] = [
          afloatNow.at[0] - board.left,
          afloatNow.at[1] - (scrollY - plan.top) - board.top - 0.34 * ride.length - 10
        ];
        const put = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        if (put !== kayak.day) day.style.transform = kayak.day = put;
        const space = board.top + y - 20 - words.getBoundingClientRect().bottom;
        day.style.opacity = Math.min(1 - afloatNow.drop, clamp01(space / 8));
      };

      // A touch or a mouse on the water leaves rings on it. It only looks: taps and scrolls go where they always did.
      let last = [0, 0, 0];
      const touch = e => {
        const now = performance.now();
        const [x, y] = [e.clientX, e.clientY + scrollY];
        const press = e.type === 'pointerdown';
        if (!press && (now - last[2] < 90 || Math.hypot(x - last[0], y - last[1]) < 36)) return;
        last = [x, y, now];
        rings = [...rings.slice(-5), last];
      };
      if (!reduceMotion) {
        addEventListener('pointermove', touch, { passive: true });
        addEventListener('pointerdown', touch, { passive: true });
      }

      // The opening: a ring draws itself and spins on a black screen, flies into the header logo, which comes into
      // focus as the ring dissolves; then the river pours down from the top. Any scroll, tap or key skips to the end.
      if (intro.plays) {
        try {
          sessionStorage.setItem('wabia:intro', '1');
        } catch {
          // no storage: intro.plays was false, so this never runs
        }
        const cover = document.querySelector('.opening');
        const ring = cover.querySelector('.opening__ring');
        const logo = document.querySelector('.logo__mark');
        const to = logo.getBoundingClientRect();
        const from = ring.getBoundingClientRect();
        const tl = gsap
          .timeline()
          .fromTo(
            ring.querySelectorAll('circle'),
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.8, ease: 'power2.out' },
            0
          )
          .fromTo(ring, { rotation: -90 }, { rotation: 300, duration: 1.4, ease: 'power1.inOut' }, 0)
          .to(
            ring,
            {
              x: to.left + to.width / 2 - (from.left + from.width / 2),
              y: to.top + to.height / 2 - (from.top + from.height / 2),
              scale: to.width / from.width,
              duration: 0.55,
              ease: 'power3.inOut'
            },
            0.75
          )
          .to(cover, { backgroundColor: 'rgba(0, 0, 0, 0)', duration: 0.5, ease: 'power2.out' }, 0.85)
          // The ring dissolves only once it sits on the mark (98% of the way there), as the mark sharpens under it.
          .fromTo(
            logo,
            { opacity: 0, scale: 0.9, filter: 'blur(8px)' },
            { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.35, ease: 'power4.out', clearProps: 'all' },
            1.15
          )
          .to(ring, { opacity: 0, filter: 'blur(6px)', duration: 0.25, ease: 'power4.out' }, 1.2)
          .add(() => {
            intro.finish();
            gsap.to(pour, { v: 1, duration: 1, ease: 'power2.inOut' });
          }, 1.3)
          .set(cover, { autoAlpha: 0 }, 1.45);
        const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
        const skip = () => tl.progress(1, false);
        inputs.forEach(e => addEventListener(e, skip, { passive: true }));
        tl.eventCallback('onComplete', () => inputs.forEach(e => removeEventListener(e, skip)));
      }

      rebuild();
      ScrollTrigger.addEventListener('refresh', rebuild);
      gsap.ticker.add(frame);
      // With reduced motion nothing scroll-driven refreshes, so re-measure on resize and once the fonts are in.
      if (reduceMotion) {
        addEventListener('resize', rebuild);
        document.fonts.ready.then(rebuild);
      }
      return () => {
        ScrollTrigger.removeEventListener('refresh', rebuild);
        gsap.ticker.remove(frame);
        removeEventListener('resize', rebuild);
        removeEventListener('pointermove', touch);
        removeEventListener('pointerdown', touch);
        canvas.removeEventListener('webglcontextlost', lost);
        canvas.removeEventListener('webglcontextrestored', back);
      };
    },
    { scope: root }
  );

  return (
    <>
      <div ref={root} className="river" aria-hidden="true">
        <canvas />
      </div>
      {intro.plays && (
        <div className="opening" aria-hidden="true">
          <svg className="opening__ring" viewBox="0 0 48 48">
            <circle className="opening__glow" cx="24" cy="24" r="20" pathLength="1" />
            <circle cx="24" cy="24" r="20" pathLength="1" />
          </svg>
        </div>
      )}
    </>
  );
}

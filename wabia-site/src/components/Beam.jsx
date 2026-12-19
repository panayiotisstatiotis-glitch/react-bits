import { useRef } from 'react';
import { lengths, meander, shifted, sliceFrom } from '../beam.js';
import { gsap, intro, reduceMotion, ScrollTrigger, useGSAP } from '../motion.js';

// The home page's river of blue light: a band half the window wide that meanders down the whole page from under the
// logo, sweeping from one side to the other in long S-bends and flowing all the time. It runs under the page, so
// letters, phones and cards sit on top of it, and never takes a tap; the key elements hide it where they cover it
// (the mask) and light up while they are on screen. Panels painted over it (the hero's screen and paper, the Process
// sheet) carry a copy of it between their background and their content (.beam-layer).
// Its lines are worked out once per layout, in page coordinates (beam.js meander); each frame draws the stretch near
// the screen, re-cut every 240px of scroll, and moves it with the page. The look and the flow: styles.css.

const STEP = 6; // px down the page between the river's points
const PERIOD = 240; // every strand's dash pattern is this long (styles.css); the drawn stretch is re-cut this often
// The strands, deep blue to ice (styles.css), each this far to the side of the centre, in half-widths of the band:
// the deep ones near the banks, the bright ones down the middle, where a river runs fastest.
const STRANDS = [-0.72, 0.64, -0.42, 0.36, -0.14, 0.18, 0.02];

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

export default function Beam() {
  const root = useRef(null);

  useGSAP(
    () => {
      const el = root.current;
      const flow = el.querySelector('.beam__flow');
      const [mist, bed, core] = ['mist', 'bed', 'core'].map(c => flow.querySelector(`.beam__${c}`));
      const strands = [...flow.querySelectorAll('.beam__strand')];
      const holesGroup = el.querySelector('.beam__holes');
      const svgNS = 'http://www.w3.org/2000/svg';

      // The copies: the river's paths in a group shifted by where the host sits and by the scroll (the paths are in
      // page coordinates). The Process copy is clipped to the sheet as it grows. With reduced motion the hero is
      // plain page: no copies there.
      const layers = [...document.querySelectorAll('.beam-layer')]
        .filter(host => !reduceMotion || !host.closest('.hero'))
        .map(host => {
          const g = el.querySelector('svg > g').cloneNode(true);
          g.removeAttribute('mask');
          g.querySelector('.beam__flow').removeAttribute('transform');
          const wrap = document.createElementNS(svgNS, 'g');
          wrap.append(g);
          host.replaceChildren(wrap);
          return {
            host,
            wrap,
            paths: ['mist', 'bed', 'core'].map(c => g.querySelector(`.beam__${c}`)),
            strands: [...g.querySelectorAll('.beam__strand')],
            sheet: host.classList.contains('beam-layer--sheet') ? host.previousElementSibling : null,
            on: false,
            at: '',
            d: null,
            clip: ''
          };
        });

      // Rects are read once per frame, after the scenes have moved for it.
      let rects = new Map();
      const rect = e => {
        let r = rects.get(e);
        if (!r) rects.set(e, (r = e.getBoundingClientRect()));
        return r;
      };

      const build = () => {
        const $ = s => document.querySelector(s);
        const $$ = s => [...document.querySelectorAll(s)];
        const W = document.documentElement.clientWidth;
        // The band's half-width (its CSS width is half the window), and how far past the page (and the screen) to
        // draw: a bend's band reaches that far out from its centre line.
        const hw = parseFloat(getComputedStyle(bed).strokeWidth) / 2;
        const pad = hw + 80;
        const centre = meander(W, innerHeight, -pad, document.documentElement.scrollHeight + pad, STEP);
        const lines = STRANDS.map(o => {
          const pts = shifted(centre, o * hw);
          return { pts, cum: lengths(pts) };
        });
        // The key elements light up while on screen; these hide the river where they cover it, as visible as they are.
        const lits = [
          [$('.hero__phone')],
          [$('.search')],
          $$('.concept__device .phone'),
          [$('.pboard')],
          [$('#pricing .ticket--featured')],
          [$('#shops .shop--popular')],
          [$('.footer__cta .btn')]
        ]
          .map(els => els.filter(Boolean))
          .filter(els => els.length);
        const hiders = [
          $('.hero__phone'),
          $('.search'),
          ...$$('.concept__device .phone'),
          ...$$('#pricing .ticket'),
          ...$$('#shops .ticket'),
          $('.footer__cta .btn')
        ].filter(Boolean);
        holesGroup.replaceChildren();
        const holes = hiders.map(h => {
          h.setAttribute('data-beam-hide', '');
          const r = document.createElementNS(svgNS, 'rect');
          r.setAttribute('rx', parseFloat(getComputedStyle(h).borderTopLeftRadius) || 0);
          holesGroup.append(r);
          return { el: h, r, last: '' };
        });
        return {
          centre,
          lines,
          pad,
          hw,
          lits,
          holes,
          on: lits.map(() => null),
          cut: '',
          d: '',
          strands: [],
          at: '',
          y: ''
        };
      };

      let river = null;
      // The river rests once nothing that moves it has changed for 3 s (the scroll, the opening's pour, the window),
      // so a page left open costs a phone nothing but the flow. The elements it passes behind only move with the
      // scroll (scenes catch up within 0.6 s, arrivals finish within 1.5 s); a re-measure wakes it too.
      let still = '';
      let since = 0;
      const rebuild = () => {
        river = build();
        since = performance.now();
        frame();
      };

      // After the opening ring lands, the river pours down the screen from the top (pour 0 → 1).
      const draw = { v: intro.plays ? 0 : 1 };

      const frame = () => {
        if (!river) return;
        const now = performance.now();
        const sy = scrollY;
        const vh = innerHeight;
        const moving = `${draw.v} ${sy} ${innerWidth} ${vh}`;
        if (moving !== still) {
          still = moving;
          since = now;
        } else if (now - since > 3000) return;
        rects = new Map();
        const { centre, lines, pad, hw, lits, holes } = river;
        // Read everything first, then write.
        const lit = lits.map(els =>
          els.some(e => {
            const r = rect(e);
            return r.width > 0 && r.top < vh * 0.8 && r.bottom > 0 && opacityOf(e) > 0.5;
          })
        );
        const boxes = holes.map(({ el: h }) => {
          const r = rect(h);
          const o = r.bottom > 0 && r.top < vh && r.width > 0 ? opacityOf(h) : 0;
          return o ? `${r.left} ${r.top} ${r.width} ${r.height} ${o.toFixed(2)}` : '0 0 0 0 0';
        });
        // Which copies are on screen (the paper is hidden until the hero zooms out), and where.
        // (Measured on the panel: a copy that is off is not laid out. Each fills its panel.)
        const spots = layers.map(l => {
          const r = rect(l.host.parentElement);
          const on = r.width > 0 && r.bottom > 0 && r.top < vh && opacityOf(l.host.parentElement) > 0;
          if (!on || !l.sheet) return { on, r };
          const sh = rect(l.sheet);
          const round = parseFloat(getComputedStyle(l.sheet).borderTopLeftRadius) * (sh.width / l.sheet.offsetWidth);
          const px = v => `${v.toFixed(1)}px`;
          return {
            on: sh.bottom > 0 && sh.top < vh,
            r,
            clip: `inset(${px(sh.top - r.top)} ${px(r.right - sh.right)} ${px(r.bottom - sh.bottom)} ${px(sh.left - r.left)} round ${px(round || 0)})`
          };
        });

        // The stretch from a band's reach above the screen to one below it, cut on whole periods, so it changes only
        // every 240px of scroll; the strands start on whole dash periods along their lines, so their streaks stay put
        // as it changes. While the river pours in, it ends at the pour, which starts a half-width above the screen.
        const per = PERIOD / STEP;
        const i0 = Math.max(0, Math.floor(sy / STEP / per) * per);
        let i1 = Math.min(centre.length - 1, Math.ceil((sy + vh + 2 * pad) / STEP / per) * per);
        if (draw.v < 1) i1 = Math.min(i1, Math.floor((sy + pad - hw + draw.v * (vh + 2 * hw)) / STEP));
        const cut = `${draw.v > 0 ? i0 : 0} ${draw.v > 0 ? i1 : 0}`;
        if (cut !== river.cut) {
          river.cut = cut;
          const on = draw.v > 0 && i1 > i0;
          river.d = on ? sliceFrom(centre, null, i0, i1, 0) : '';
          river.strands = lines.map(l => (on ? sliceFrom(l.pts, l.cum, i0, i1, PERIOD) : ''));
          [mist, bed, core].forEach(p => p.setAttribute('d', river.d));
          strands.forEach((s, i) => s.setAttribute('d', river.strands[i]));
        }
        const at = `translate(0 ${(-sy).toFixed(1)})`;
        if (at !== river.at) flow.setAttribute('transform', (river.at = at));
        layers.forEach((l, i) => {
          const { on, r, clip } = spots[i];
          if (on !== l.on) l.host.classList.toggle('is-on', (l.on = on));
          if (!on) return;
          const lat = `translate(${(-r.left).toFixed(1)} ${(-r.top - sy).toFixed(1)})`;
          if (lat !== l.at) l.wrap.setAttribute('transform', (l.at = lat));
          if (l.d !== river.d) {
            l.paths.forEach(p => p.setAttribute('d', river.d));
            l.strands.forEach((s, j) => s.setAttribute('d', river.strands[j]));
            l.d = river.d;
          }
          if (clip && clip !== l.clip) l.host.style.clipPath = l.clip = clip;
        });
        lits.forEach((els, i) => {
          if (river.on[i] === lit[i]) return;
          river.on[i] = lit[i];
          els.forEach(e => e.classList.toggle('is-lit', lit[i]));
        });
        holes.forEach((h, i) => {
          if (h.last === boxes[i]) return;
          h.last = boxes[i];
          const [x, y, w, hgt, o] = boxes[i].split(' ');
          h.r.setAttribute('x', x);
          h.r.setAttribute('y', y);
          h.r.setAttribute('width', w);
          h.r.setAttribute('height', hgt);
          h.r.setAttribute('fill-opacity', o);
        });
        const drawn = `${Math.round(sy)}`;
        if (drawn !== river.y) el.dataset.y = river.y = drawn;
      };

      // The opening: a ring draws itself and spins on a black screen, flies into the header logo, which comes into
      // focus as the ring dissolves; then the river pours down from the top. Any scroll, tap or key skips to the end.
      if (intro.plays) {
        try {
          sessionStorage.setItem('wabia:intro', '1');
        } catch {
          // no storage: intro.plays was false, so this never runs
        }
        const cover = document.querySelector('.beam-intro');
        const ring = cover.querySelector('.beam__ring');
        const logo = document.querySelector('.logo__mark');
        const to = logo.getBoundingClientRect();
        const from = ring.getBoundingClientRect();
        const tl = gsap
          .timeline()
          .fromTo(
            ring.querySelectorAll('circle'),
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' },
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
            gsap.to(draw, { v: 1, duration: 1, ease: 'power2.inOut' });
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
        layers.forEach(({ host }) => {
          host.replaceChildren();
          host.classList.remove('is-on');
          host.style.clipPath = '';
        });
      };
    },
    { scope: root }
  );

  return (
    <>
      <div ref={root} className="beam" aria-hidden="true">
        <svg>
          <defs>
            <mask id="beam-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="#fff" />
              <g className="beam__holes" fill="#000" />
            </mask>
          </defs>
          <g mask="url(#beam-mask)">
            <g className="beam__flow">
              <path className="beam__mist" />
              <path className="beam__bed" />
              <path className="beam__core" />
              {STRANDS.map((o, i) => (
                <path key={o} className={`beam__strand beam__strand--${i + 1}`} />
              ))}
            </g>
          </g>
        </svg>
      </div>
      {intro.plays && (
        <div className="beam-intro" aria-hidden="true">
          <svg className="beam__ring" viewBox="0 0 48 48">
            <circle className="beam__ring-glow" cx="24" cy="24" r="20" pathLength="1" />
            <circle cx="24" cy="24" r="20" pathLength="1" />
          </svg>
        </div>
      )}
    </>
  );
}

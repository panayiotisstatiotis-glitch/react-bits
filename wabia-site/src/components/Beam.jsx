import { useRef } from 'react';
import { band, lengths, meander, reachFor, slant, sliceFrom, squeeze, swing, weave } from '../beam.js';
import { gsap, intro, reduceMotion, ScrollTrigger, useGSAP } from '../motion.js';

// The home page's river of blue light: a band half the window wide that meanders down the whole page from under the
// logo, sweeping from one side to the other in long S-bends and flowing all the time. Where it reaches a key element
// (the phones, the search card, the van or its road, the picked plans, the last button) it narrows to fit, runs on
// the element's centre behind it, and opens out again (beam.js squeeze); seven strands weave across it from bank to
// bank, so its blues mix. It runs under the page, so letters, phones and cards sit on top of it, and never takes a
// tap; the key elements hide it where they cover it (the mask) and light up while they are on screen. Panels painted
// over it (the hero's screen and paper, the Process sheet) carry a copy of it between their background and their
// content (.beam-layer).
// Its meander is worked out once per layout, in page coordinates; each frame draws the stretch near the screen, cut
// every 240px of scroll and narrowed where the key elements are now (re-drawn only when the cut or an element moves),
// and moves it with the page. The look and the flow: styles.css.

const PERIOD = 240; // every strand's dash pattern is this long (styles.css); the drawn stretch is cut this often
const BANDS = [1.28, 1, 0.6]; // mist, bed and core: their widths as shares of the river's
const WIDEN = 1.3; // the narrowing reaches this much further than the pull (beam.js squeeze)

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

// Key elements are measured to the half pixel and to the percent of how much they show, and the river is drawn from
// those values: it is drawn again only when one of them changes, and then exactly as they say.
const halfPx = v => Math.round(v * 2) / 2;
const gorgeKey = g => `${g.top} ${g.bottom} ${g.cx} ${g.half} ${g.s}`;

export default function Beam() {
  const root = useRef(null);

  useGSAP(
    () => {
      const el = root.current;
      const flow = el.querySelector('.beam__flow');
      const bands = ['mist', 'bed', 'core'].map(c => flow.querySelector(`.beam__${c}`));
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
            bands: ['mist', 'bed', 'core'].map(c => g.querySelector(`.beam__${c}`)),
            strands: [...g.querySelectorAll('.beam__strand')],
            sheet: host.classList.contains('beam-layer--sheet') ? host.previousElementSibling : null,
            on: false,
            at: '',
            key: null,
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
        // px down the page between the river's rows: 12 below 1000px wide, where a phone redraws the river every frame
        // while it follows a moving element (half the rows look the same at that size and cost half as much), else 6.
        const wide = matchMedia('(min-width: 1000px)').matches;
        const step = wide ? 6 : 12;
        const vh = innerHeight;
        // The river's half-width (it is half the window wide), and how far past the page (and the screen) to draw:
        // a bend's mist reaches that far out from its centre line.
        const hw = W / 4;
        const pad = BANDS[0] * hw + 80;
        const rows = meander(W, vh, -pad, document.documentElement.scrollHeight + pad, step);
        const xs = rows.map(p => p[0]);
        const ys = rows.map(p => p[1]);
        const last = rows.length - 1;
        const wave = swing(W, vh);
        const widths = strands.map(s => parseFloat(getComputedStyle(s).strokeWidth) || 0);

        // The river's centre, half-width and slant at rows r0 - 1 .. r1 + 1 (index r - r0 + 1), narrowed into pulls.
        const shape = (r0, r1, pulls) => {
          const X = [];
          const H = [];
          for (let r = r0 - 1; r <= r1 + 1; r++) {
            const q = Math.min(Math.max(r, 0), last);
            const [x, h] = squeeze(xs[q], hw, ys[q], pulls);
            X.push(x);
            H.push(h);
          }
          return { X, H, K: X.map((_, i) => slant(X, i, step)) };
        };
        // Strand j at rows r0..r1 of their shape: weaving across the room the river gives it.
        const strandPts = (j, r0, r1, { X, H, K }) => {
          const pts = [];
          for (let r = r0; r <= r1; r++) {
            const i = r - r0 + 1;
            pts.push([X[i] + weave(ys[r], j, wave) * Math.max(H[i] - widths[j] / 2 - 1, 0) * K[i], ys[r]]);
          }
          return pts;
        };
        // Where the river runs free: how far along each strand every row is. Each strand's dash pattern is laid
        // along these (plus whatever the narrowings above have added), so its streaks keep their place on the river
        // wherever the drawn stretch starts.
        const free = shape(0, last, []);
        const cums = strands.map((_, j) => lengths(strandPts(j, 0, last, free)));

        // The key elements the river narrows into (on narrow screens the van's road: its x, the steps' rows). They
        // light up while on screen; these hide the river where they cover it, as visible as they are.
        const road = wide ? null : $('.tl__steps');
        const keys = [
          [$('.hero__phone')],
          [$('.search')],
          $$('.concept__device .phone'),
          [$('.van')],
          [$('#pricing .ticket--featured')],
          [$('#shops .shop--popular')],
          [$('.footer__cta .btn')]
        ]
          .map(els => els.filter(Boolean))
          .filter(els => els.length)
          .map(els => ({ els, road: road && els[0].matches('.van') ? road : null }));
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
          xs,
          ys,
          last,
          step,
          hw,
          pad,
          cums,
          shape,
          strandPts,
          keys,
          lits,
          holes,
          excess: new Map(),
          on: lits.map(() => null),
          key: '',
          d: BANDS.map(() => ''), // what key '' means: nothing drawn yet, so a copy shown during the pour gets blanks
          strands: cums.map(() => ''),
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

      // How much longer each strand runs through a group of narrowings than it would run free: through all of it, or
      // down to row end. Cached (a few dozen at most): a group only changes while its elements move.
      const excessOf = (c, end) => {
        const { last, pad, cums, shape, strandPts, step } = river;
        const r0 = Math.max(0, Math.floor((c.from + pad) / step) - 1);
        const r1 = end ?? Math.min(last, Math.ceil((c.to + pad) / step) + 1);
        const key = `${c.gs.map(gorgeKey).join('|')} ${r1}`;
        let e = river.excess.get(key);
        if (!e) {
          const s = shape(r0, r1, c.gs);
          e = cums.map((cum, j) => lengths(strandPts(j, r0, r1, s)).at(-1) - (cum[r1] - cum[r0]));
          if (river.excess.size > 48) river.excess.clear();
          river.excess.set(key, e);
        }
        return e;
      };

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
        const { xs, ys, last, step, hw, pad, cums, shape, strandPts, keys, lits, holes } = river;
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
        // The key elements where they are now, in page px, each counting as much as it shows (a group: its most
        // visible member's box, all its members' opacity), and how far above and below them the river eases in.
        const gorges = [];
        for (const { els, road } of keys) {
          const os = els.map(e => (rect(e).width > 0 ? opacityOf(e) : 0));
          const shown = os.reduce((p, q) => p + q, 0);
          const s = Math.round(Math.min(1, shown) * 100) / 100;
          if (s < 0.01) continue;
          const r = rect(els[os.indexOf(Math.max(...os))]);
          const span = road ? rect(road) : r;
          const top = halfPx(span.top + sy);
          const bottom = halfPx(span.bottom + sy);
          const cx = halfPx(r.left + r.width / 2);
          const mid = Math.min(Math.max(Math.round(((top + bottom) / 2 + pad) / step), 0), last);
          const reach = reachFor(Math.abs(cx - xs[mid]), vh);
          gorges.push({
            top,
            bottom,
            cx,
            half: halfPx(r.width / 2),
            s,
            reach,
            from: top - WIDEN * reach,
            to: bottom + WIDEN * reach
          });
        }
        // Elements whose reaches meet (or nearly: within a dash period) narrow the river together.
        gorges.sort((p, q) => p.from - q.from);
        const groups = [];
        for (const g of gorges) {
          const c = groups.at(-1);
          if (c && g.from < c.to + PERIOD + 3 * step) {
            c.gs.push(g);
            c.to = Math.max(c.to, g.to);
          } else groups.push({ gs: [g], from: g.from, to: g.to });
        }

        // The stretch from a band's reach above the screen to one below it, cut on whole periods, so it changes only
        // every 240px of scroll. While the river pours in, it ends at the pour, which starts a half-width above the
        // screen. The strands start a dash period higher, at a whole period of how far along them the river has run
        // to there: its free length plus what every narrowing above has added (and the part of the one it is in). So
        // their streaks keep their place on the river wherever the stretch starts.
        const per = PERIOD / step;
        const i0 = Math.max(0, Math.floor(sy / step / per) * per);
        let i1 = Math.min(last, Math.ceil((sy + vh + 2 * pad) / step / per) * per);
        if (draw.v < 1) i1 = Math.min(i1, Math.floor((sy + pad - hw + draw.v * (vh + 2 * hw)) / step));
        const a = Math.max(0, i0 - per);
        const near = groups.filter(c => c.to >= ys[a] && c.from < ys[i1]);
        const offs = cums.map(() => 0);
        for (const c of groups) {
          if (c.from >= ys[a]) break;
          excessOf(c, c.to < ys[a] ? undefined : a).forEach((e, j) => (offs[j] += e));
        }
        const on = draw.v > 0 && i1 > i0;
        const key = on
          ? `${i0} ${i1} ${draw.v < 1} ${near.map(c => c.gs.map(gorgeKey).join('|')).join('/')} ${offs.map(Math.round)}`
          : '';
        if (key !== river.key) {
          river.key = key;
          if (on) {
            const pulls = near.flatMap(c => c.gs);
            const s = shape(a, i1, pulls);
            const bandYs = ys.slice(i0, i1 + 1);
            // Each bank sits the band's half-width across the river from its centre: further along the row where it
            // slants, so the river is as wide across a slant as it is straight.
            river.d = BANDS.map(f => {
              const lefts = [];
              const rights = [];
              for (let r = i0; r <= i1; r++) {
                const i = r - a + 1;
                const w = f * s.H[i] * s.K[i];
                lefts.push(s.X[i] - w);
                rights.push(s.X[i] + w);
              }
              return band(lefts, rights, bandYs, draw.v < 1);
            });
            river.strands = cums.map((cum, j) => {
              const pts = strandPts(j, a, i1, s);
              const along = lengths(pts).map(v => v + cum[a] + offs[j]);
              return sliceFrom(pts, along, i0 - a, i1 - a, PERIOD);
            });
          } else {
            river.d = BANDS.map(() => '');
            river.strands = cums.map(() => '');
          }
          bands.forEach((p, i) => p.setAttribute('d', river.d[i]));
          strands.forEach((p, i) => p.setAttribute('d', river.strands[i]));
        }
        const at = `translate(0 ${(-sy).toFixed(1)})`;
        if (at !== river.at) flow.setAttribute('transform', (river.at = at));
        layers.forEach((l, i) => {
          const { on: shown, r, clip } = spots[i];
          if (shown !== l.on) l.host.classList.toggle('is-on', (l.on = shown));
          if (!shown) return;
          const lat = `translate(${(-r.left).toFixed(1)} ${(-r.top - sy).toFixed(1)})`;
          if (lat !== l.at) l.wrap.setAttribute('transform', (l.at = lat));
          if (l.key !== river.key) {
            l.bands.forEach((p, j) => p.setAttribute('d', river.d[j]));
            l.strands.forEach((p, j) => p.setAttribute('d', river.strands[j]));
            l.key = river.key;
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
              {[1, 2, 3, 4, 5, 6, 7].map(n => (
                <path key={n} className={`beam__strand beam__strand--${n}`} />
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

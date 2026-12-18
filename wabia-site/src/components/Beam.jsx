import { useRef } from 'react';
import { beamPath, progressAt, riverTo, spreadAt, tEnter } from '../beam.js';
import { gsap, intro, reduceMotion, ScrollTrigger, useGSAP } from '../motion.js';

// The home page's river of blue light. It leaves the logo, pours down the page as you scroll, its front trailing about
// two-thirds down the screen, passes behind each section's key element (which lights up as the light reaches it), and
// ends inside the last "Request a quote". It runs under the whole page, so letters, phones and cards sit on top of it,
// and never takes a tap; the elements it goes through hide it (the mask). Panels painted over it (the hero's screen and
// paper, the Process sheet) carry a copy of it between their background and their content (.beam-layer).
// The route is rebuilt whenever ScrollTrigger re-measures; each point rides on an element's live position.
// Geometry and timing: beam.js. The look and the flow: styles.css.

const WIDE = 1000; // the scenes' breakpoint
const HOT = 140; // the bright stretch behind the tip, px
// How the river winds (beam.js riverTo): bends of radius r, and waves amp px out from its lane every `wave` px.
const SHAPE = { wide: { r: 140, wave: 560, amp: 56 }, narrow: { r: 56, wave: 240, amp: 12 } };
// The river's strands, deep blue to ice (styles.css), each this far to the side of the centre, in half-widths of the
// band. They are drawn from the front back, so their streaks keep pace with the front as it moves.
const STRANDS = [-0.6, 0.55, -0.25, 0.3, 0, -0.08, 0.12];

// Offset of el inside ancestor, ignoring transforms (and the stage's own sticky shift).
function offIn(el, ancestor) {
  let x = 0;
  let y = 0;
  let e = el;
  for (; e && e !== ancestor; e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  if (e === ancestor) return [x, y];
  const a = el.getBoundingClientRect();
  const b = ancestor.getBoundingClientRect();
  return [a.left - b.left, a.top - b.top];
}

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
      const [mist, bed, hot] = ['mist', 'bed', 'hot'].map(c => el.querySelector(`.beam__${c}`));
      const strands = [...el.querySelectorAll('.beam__strand')];
      const tip = el.querySelector('.beam__tip');
      const holesGroup = el.querySelector('.beam__holes');
      const svgNS = 'http://www.w3.org/2000/svg';

      // The copies: the river's paths, in a group shifted by where the host sits (the paths are in screen space). The
      // Process copy is clipped to the sheet as it grows. With reduced motion the hero is plain page: no copies there.
      const layers = [...document.querySelectorAll('.beam-layer')]
        .filter(host => !reduceMotion || !host.closest('.hero'))
        .map(host => {
          const g = el.querySelector('svg > g').cloneNode(true);
          g.removeAttribute('mask');
          const wrap = document.createElementNS(svgNS, 'g');
          wrap.append(g);
          host.replaceChildren(wrap);
          return {
            host,
            wrap,
            paths: ['mist', 'bed', 'hot'].map(c => g.querySelector(`.beam__${c}`)),
            strands: [...g.querySelectorAll('.beam__strand')],
            tip: g.querySelector('.beam__tip'),
            sheet: host.classList.contains('beam-layer--sheet') ? host.previousElementSibling : null,
            on: false,
            at: '',
            d: null,
            tipAt: '',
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
        rects = new Map();
        const $ = s => document.querySelector(s);
        const $$ = s => [...document.querySelectorAll(s)];
        const sy = scrollY;
        const vh = innerHeight;
        const L = Math.round(vh * 0.66); // the tip's line on screen
        const hH = $('.header').offsetHeight;
        const wide = innerWidth >= WIDE;
        const shape = wide ? SHAPE.wide : SHAPE.narrow;
        // The band's half-width (its CSS width follows the same breakpoint), for the strands' places across it.
        const hw = parseFloat(getComputedStyle(bed).strokeWidth) / 2;
        // The lanes: the middle of the page margins (the text's gutter), however wide the window.
        const W = document.documentElement.clientWidth;
        const gutter = parseFloat(getComputedStyle($('.header__bar')).paddingLeft);
        const laneL = Math.max(gutter / 2, hw);
        const laneR = W - laneL;
        const st = id => (reduceMotion ? null : ScrollTrigger.getById(id));
        const sceneAt = (t, f) => t.start + f * (t.end - t.start);

        const nodes = [];
        const lits = [];
        // A point riding on element e: x fixed, y = e's live top + dy. Its time defaults to when it crosses the tip's
        // line, which holds for anything not inside a held stage (a stage's points use their track, which never sticks).
        const on = (e, x, dy, at = rect(e).top + sy + dy - L, flow = true) =>
          nodes.push({ p: () => [x, rect(e).top + dy], at, flow });
        const scene = (stage, x, dy, at) => on(stage, x, dy, at, false);
        // The next segment passes through els: they light up as the light reaches them.
        const lit = els => els.length && lits.push({ els, i: nodes.length - 1 });
        // The next segment is the van's road: it stays straight.
        const paved = () => (nodes[nodes.length - 1].straight = true);

        const page = document.documentElement;
        const logo = rect($('.logo__mark'));
        // From under the logo straight on to the first stage: one long run, so it sweeps out in a wide curve. A logo far
        // from the lane (a window wider than the header bar) slides down into the margin first.
        const lx = logo.left + logo.width / 2;
        on(page, lx, logo.bottom + 2);
        if (lx - laneL > shape.r) on(page, laneL, logo.bottom + 2 + lx - laneL);

        const heroTrack = $('.hero__track');
        const heroStage = $('.hero__stage');
        const heroPhone = $('.hero__phone');
        const search = $('.search');
        const workTrack = $('.work__track');
        const workStage = $('.work__stage');
        const phones = $$('.concept__device .phone');
        const pStage = $('.process__stage');
        const pTrack = $('.process__track');
        const board = $('.pboard');
        const btn = $('.footer__cta .btn');
        const hero = st('hero');
        const work = st('work');
        const process = st('process');
        const held = L - hH; // the tip's line inside a stage held under the header

        if (wide) {
          // Wide: the left gutter down to the hero, across under the phone to the Work phone's column, down through
          // the search card and the Work phone, back to the left gutter, along the process road to the van, out to the
          // right gutter, across each price stage, and into the last button.
          const [px, py] = offIn(phones[0], workStage);
          const xr = rect(workStage).left + px + phones[0].offsetWidth / 2;
          if (hero) {
            scene(heroStage, laneL, held, hero.start);
            scene(heroStage, laneL, held, sceneAt(hero, 0.55));
            lit([heroPhone]);
            scene(heroStage, xr, held, sceneAt(hero, 0.8));
            scene(heroStage, xr, held, hero.end);
          } else {
            on(heroTrack, laneL, heroTrack.offsetHeight - 40);
            lit([heroPhone]);
            on(heroTrack, xr, heroTrack.offsetHeight - 40);
          }
          lit([search]);
          on(search, xr, search.offsetHeight / 2);
          lit(phones);
          if (work) {
            on(workStage, xr, py + 24, rect(workTrack).top + sy + py + 24 - L);
            scene(workStage, xr, py + phones[0].offsetHeight - 24, work.end);
          }
          // Back to the left gutter for the process road, or (no road) straight on to the right one.
          on(workTrack, xr, workTrack.offsetHeight - 36);
          on(workTrack, process ? laneL : laneR, workTrack.offsetHeight - 36);
          if (process) {
            const pin = $('.tl__pin');
            const road = offIn(pin, pStage)[1] + pin.offsetHeight / 2;
            const tl = $('.tl');
            const van = rect(tl).left + tl.offsetWidth / 2;
            const at = rect(pTrack).top + sy + road - L;
            on(pStage, laneL, road, at);
            paved();
            on(pStage, van, road, at);
            paved();
            lit([board]);
            scene(pStage, van, road, sceneAt(process, 0.9));
            paved();
            scene(pStage, laneR, road, process.end);
            on(pTrack, laneR, pTrack.offsetHeight + 40); // then straight back down to the tip's line
          } else lit([board]);
          // Price stages: right to left across the pricing cards, left to right across the shop cards.
          for (const [sel, key, id, from, to] of [
            ['#pricing', '.ticket--featured', 'plan-hold', laneR, laneL],
            ['#shops', '.shop--popular', 'shop-hold', laneL, laneR]
          ]) {
            const hold = st(id);
            const keyEl = [$(`${sel} ${key}`)];
            if (hold) {
              const stage = $(`${sel} .pricing__stage`);
              scene(stage, from, held, hold.start);
              scene(stage, from, held, sceneAt(hold, 0.1));
              lit(keyEl);
              scene(stage, to, held, sceneAt(hold, 0.7));
              scene(stage, to, held, hold.end);
            } else {
              const row = $(`${sel} .tickets`);
              on(row, from, row.offsetHeight / 2);
              lit(keyEl);
              on(row, to, row.offsetHeight / 2);
            }
          }
          on(btn, laneR, btn.offsetHeight / 2);
        } else {
          // Narrow: down the left gutter, reaching in to each key element and back out.
          const lane = laneL;
          // Jog in from the lane above e, down through it at x, and back out below it. A jog too short for its bends
          // slants in and out instead. On a road (the van's), the way down stays straight.
          const through = (e, x, els, g = 20, road = false) => {
            const slant = Math.abs(x - lane) < 2 * shape.r ? 3 * Math.abs(x - lane) + 30 : 0;
            on(e, lane, -g - slant);
            on(e, x, -g);
            if (road) paved();
            lit(els);
            on(e, x, e.offsetHeight + g);
            on(e, lane, e.offsetHeight + g + slant);
          };
          // Reach into the middle of a held stage at the tip's line and back out 28px lower.
          const tap = (stage, t, els) => {
            const cx = rect(stage).left + stage.offsetWidth / 2;
            scene(stage, lane, held, t.start);
            lit(els);
            scene(stage, cx, held, sceneAt(t, 0.08));
            scene(stage, cx, held + 28, sceneAt(t, 0.92));
            scene(stage, lane, held + 28, t.end);
          };
          if (hero) tap(heroStage, hero, [heroPhone]);
          else lit([heroPhone]);
          const sr = rect(search);
          through(search, sr.left + sr.width / 2, [search]);
          if (work) tap(workStage, work, phones);
          else lit(phones);
          const pin = rect($('.tl__pin'));
          through($('.tl__steps'), pin.left + pin.width / 2, [board], 16, true);
          for (const [sel, key] of [
            ['#pricing', '.ticket--featured'],
            ['#shops', '.shop--popular']
          ]) {
            const row = $(`${sel} .tickets`);
            const rr = rect(row);
            through(row, rr.left + rr.width / 2, [$(`${sel} ${key}`)]);
          }
          on(btn, lane, btn.offsetHeight / 2);
        }
        lit([btn]);
        const br = rect(btn);
        on(btn, br.left + br.width / 2, btn.offsetHeight / 2);

        // Times: horizontal runs between flow points get scroll of their own (kept on screen), and the end is reached
        // by the bottom of the page.
        const pts = nodes.map(n => n.p());
        const ats = spreadAt(
          pts,
          nodes.map(n => n.at),
          nodes.map(n => n.flow),
          { lead: vh - L - 100, lag: L - hH - 120 }
        );
        const max = ScrollTrigger.maxScroll(window);
        for (let i = ats.length - 1; i >= 0; i--) ats[i] = Math.min(ats[i], i === ats.length - 1 ? max : ats[i + 1]);

        // The elements the line passes behind punch holes in it, as visible as they are.
        // The van covers the line it rides on phones; on wide screens the line runs under its wheels.
        const vanHides = innerWidth < WIDE ? [$('.pboard__van .van')] : [];
        const hiders = [
          heroPhone,
          search,
          ...phones,
          ...vanHides,
          ...$$('#pricing .ticket'),
          ...$$('#shops .ticket'),
          btn
        ];
        holesGroup.replaceChildren();
        const holes = hiders.map(h => {
          h.setAttribute('data-beam-hide', '');
          const r = document.createElementNS(svgNS, 'rect');
          r.setAttribute('rx', parseFloat(getComputedStyle(h).borderTopLeftRadius) || 0);
          holesGroup.append(r);
          return { el: h, r, last: '' };
        });

        el.dataset.route = wide ? 'wide' : 'narrow';
        el.dataset.end = nodes.length - 1;
        // Waves stay put while their stage is held: a run into a held stage is measured from the stage end.
        const river = { ...shape, w: W, straight: nodes.map(n => !!n.straight), held: nodes.map(n => !n.flow) };
        return { nodes, ats, lits, holes, hw, river, on: lits.map(() => null), d: null, tip: '', progress: '' };
      };

      let route = null;
      // The line rests once nothing that moves it has changed for 3 s (the scroll, its lag, the opening's draw, the
      // window), so a page left open costs a phone nothing. The elements it passes behind only move with the scroll
      // (scenes catch up within 0.6 s, arrivals finish within 1.5 s); a re-measure wakes it too.
      let still = '';
      let since = 0;
      const rebuild = () => {
        route = build();
        since = performance.now();
        frame();
      };

      // The tip trails the scroll by half a second, so the line is drawn rather than dragged.
      const lag = { s: 0 };
      if (!reduceMotion)
        gsap.to(lag, {
          s: () => ScrollTrigger.maxScroll(window),
          ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: 0.5, invalidateOnRefresh: true }
        });

      // After the opening ring lands, the line drops from the logo to where the scroll has it (draw 0 → 1).
      const draw = { v: intro.plays ? 0 : 1 };

      const frame = () => {
        if (!route) return;
        const now = performance.now();
        const moving = `${lag.s} ${draw.v} ${scrollY} ${innerWidth} ${innerHeight}`;
        if (moving !== still) {
          still = moving;
          since = now;
        } else if (now - since > 3000) return;
        rects = new Map();
        const { nodes, ats, lits, holes } = route;
        const s = reduceMotion ? Infinity : draw.v ? ats[0] + (lag.s - ats[0]) * draw.v : -Infinity;
        const { k, f } = progressAt(ats, s);
        // Every anchor: a bend's shape depends on the ones after it (the rects are cached for the frame).
        const pts = nodes.map(n => n.p());
        // Read everything first, then write.
        const lit = lits.map(({ els, i }) => k > i || (k === i && f >= tEnter(pts[i], pts[i + 1], rect(els[0]))));
        const vh = innerHeight;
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
        // Runs well above the screen are skipped, then the line's points there (all but the last), so the river draws
        // only what is near the screen. The strands are measured from the front, so dropping their far end leaves the
        // streaks where they are.
        let cut = 0;
        while (cut < k && pts[cut][1] < -60 && pts[cut + 1][1] < -60) cut++;
        const line = riverTo(pts, k, f, { ...route.river, from: cut });
        let skip = 0;
        while (skip + 1 < line.length && line[skip][1] < -60 && line[skip + 1][1] < -60) skip++;
        const near = line.slice(skip);
        const end = near.length - 1;
        const { d, tip: t, tail } = beamPath(near, end, 0, { r: 0, hot: HOT });

        if (d !== route.d) {
          route.strands = STRANDS.map(o => beamPath(near, end, 0, { r: 0, shift: o * route.hw, reverse: true }).d);
          route.tail = tail;
          mist.setAttribute('d', d);
          bed.setAttribute('d', d);
          hot.setAttribute('d', tail);
          strands.forEach((s, i) => s.setAttribute('d', route.strands[i]));
          route.d = d;
        }
        const tipAt = t && !reduceMotion ? `translate(${t[0].toFixed(1)} ${t[1].toFixed(1)})` : '';
        if (tipAt !== route.tip) {
          if (tipAt) tip.setAttribute('transform', tipAt);
          tip.style.opacity = tipAt ? 1 : 0;
          route.tip = tipAt;
        }
        layers.forEach((l, i) => {
          const { on, r, clip } = spots[i];
          if (on !== l.on) l.host.classList.toggle('is-on', (l.on = on));
          if (!on) return;
          const at = `translate(${(-r.left).toFixed(1)} ${(-r.top).toFixed(1)})`;
          if (at !== l.at) l.wrap.setAttribute('transform', (l.at = at));
          if (l.d !== route.d) {
            l.paths[0].setAttribute('d', route.d);
            l.paths[1].setAttribute('d', route.d);
            l.paths[2].setAttribute('d', route.tail);
            l.strands.forEach((s, j) => s.setAttribute('d', route.strands[j]));
            l.d = route.d;
          }
          if (l.tipAt !== route.tip) {
            if (route.tip) l.tip.setAttribute('transform', route.tip);
            l.tip.style.opacity = route.tip ? 1 : 0;
            l.tipAt = route.tip;
          }
          if (clip && clip !== l.clip) l.host.style.clipPath = l.clip = clip;
        });
        lits.forEach(({ els }, i) => {
          if (route.on[i] === lit[i]) return;
          route.on[i] = lit[i];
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
        const progress = (k + f).toFixed(3);
        if (progress !== route.progress) el.dataset.progress = route.progress = progress;
      };

      // The opening: a ring draws itself and spins on a black screen, flies into the header logo, which comes into
      // focus as the ring dissolves; then the line drops from it. Any scroll, tap or key skips straight to the end.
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
            gsap.to(draw, { v: 1, duration: 0.7, ease: 'power4.out' });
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
            <radialGradient id="beam-halo">
              <stop offset="0" stopColor="#2997ff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#2997ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="beam-glint">
              <stop offset="0" stopColor="#f2faff" />
              <stop offset="0.45" stopColor="#8fd0ff" stopOpacity="0.7" />
              <stop offset="1" stopColor="#2997ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g mask="url(#beam-mask)">
            <path className="beam__mist" />
            <path className="beam__bed" />
            <path className="beam__hot" />
            {STRANDS.map((o, i) => (
              <path key={o} className={`beam__strand beam__strand--${i + 1}`} />
            ))}
            <g className="beam__tip">
              <g className="beam__head">
                <circle r="34" fill="url(#beam-halo)" />
                <circle r="11" fill="url(#beam-glint)" />
                <circle r="3.5" fill="#fff" />
              </g>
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

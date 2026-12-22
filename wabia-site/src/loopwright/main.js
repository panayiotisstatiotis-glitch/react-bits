import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

/* ==========================================================================
   Loopwright — motion & interaction (sample-landing.html)
   Rules: animate only transform / opacity / filter; scroll-tied things are
   scrubbed, never timed; reduced motion gets fades and final states.
   ========================================================================== */
(() => {
  const root = document.documentElement;
  window.__lwBooted = true;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DESKTOP = '(min-width: 900px)';
  const isDesktop = () => matchMedia(DESKTOP).matches;
  const EASE = 'expo.out'; // ≈ cubic-bezier(0.16, 1, 0.3, 1), the site's one curve
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const fmt = new Intl.NumberFormat('en-US');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const mm = gsap.matchMedia();

  /* ---------- Smooth scrolling (Lenis drives the native scroll position) ---------- */
  let lenis = null;
  if (!RM) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  if (!RM && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
  }

  const scrollToY = (target, instant = false) => {
    if (lenis) return lenis.scrollTo(target, instant ? { immediate: true } : { duration: 1.4 });
    const top = typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY;
    scrollTo({ top, behavior: RM || instant ? 'auto' : 'smooth' });
  };

  // In-page links: smooth scroll, then move focus for keyboard users. "#" links have no page behind them and say so.
  const note = $('.note');
  let noteTimer;
  const saySample = () => {
    note.textContent = 'This is a sample, so this doesn’t lead anywhere.';
    note.classList.add('is-on');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => note.classList.remove('is-on'), 4000);
  };
  $$('a[href^="#"]').forEach(a =>
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      e.preventDefault();
      if (id === '#') return saySample();
      const t = $(id);
      if (!t) return;
      scrollToY(id === '#top' ? 0 : t, e.detail === 0); // detail 0 = activated from the keyboard: jump, don't glide
      t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    })
  );

  /* ---------- Shared helpers ---------- */

  // The site-wide entrance: out of focus → sharp, then a 2px "seat" settle.
  function reveal(targets, delay = 0) {
    const els = gsap.utils.toArray(targets);
    if (!els.length) return;
    if (RM) return gsap.to(els, { opacity: 1, duration: 0.6, delay, stagger: 0.06, ease: 'power1.out' });
    const stagger = 0.07;
    // Glass panels (or anything holding one) enter without the blur: a filter over a backdrop-filter re-blurs twice per frame.
    const glassy = el => el.matches('.glass') || !!el.querySelector('.glass');
    const tl = gsap.timeline({ delay });
    els.forEach((el, i) => {
      const g = glassy(el);
      tl.fromTo(
        el,
        {
          opacity: 0,
          y: 24,
          scale: 0.98,
          filter: g ? 'none' : 'blur(12px)',
          willChange: g ? 'transform, opacity' : 'transform, opacity, filter'
        },
        { opacity: 1, y: -2, scale: 1, filter: g ? 'none' : 'blur(0px)', duration: 0.9, ease: EASE },
        i * stagger
      ).to(
        el,
        { y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'transform,filter,willChange' },
        0.9 + i * stagger
      );
    });
    return tl;
  }

  // Quick blur swap for text that changes (tier name, clock).
  function swapText(el, txt, instant = false) {
    if (el._to === txt) return;
    el._to = txt;
    gsap.killTweensOf(el);
    if (RM || instant) {
      gsap.set(el, { clearProps: 'opacity,filter,transform' });
      el.textContent = txt;
      return;
    }
    gsap
      .timeline()
      .to(el, { opacity: 0, filter: 'blur(8px)', y: -4, duration: 0.12, ease: 'power2.out' })
      .add(() => {
        el.textContent = txt;
      })
      .fromTo(
        el,
        { y: 4 },
        { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.35, ease: EASE, clearProps: 'filter,transform' }
      );
  }

  /* ---------- Nav: glass 40px after it sticks (Wabia's strip sits above it) ---------- */
  const nav = $('#nav');
  const strip = $('.sample__banner');
  const navUpdate = () => nav.classList.toggle('is-scrolled', scrollY > strip.offsetHeight + 40);
  addEventListener('scroll', navUpdate, { passive: true });
  navUpdate();

  /* ==========================================================================
     HERO: refund flow loop inside the window
     ========================================================================== */
  const heroFlow = (() => {
    const win = $('#heroWin');
    const nodes = $$('.node', win);
    const fills = $$('.link i', win);
    const times = nodes.map(n => $('.node-time', n));
    const logBox = $('.log-lines', win);
    const T = [0.0, 0.21, 0.48, 0.63, 1.02, 1.27];
    const LOG = [
      ['09:14:02.000', 'trigger', 'ticket #3391 “I’d like a refund”'],
      ['09:14:02.210', 'lookup ', 'order #48213 · 2 items · €64.00'],
      ['09:14:02.480', 'policy ', 'within 30 days · unopened ✓'],
      ['09:14:02.630', 'approve', '€64.00 · auto (rule: under €100)'],
      ['09:14:03.020', 'refund ', 'issued to original payment method'],
      ['09:14:03.270', 'email  ', '“Your refund is on its way” ✓']
    ];

    function addLine(i) {
      const el = document.createElement('div');
      el.className = 'log-line';
      el.innerHTML = '<span></span><b></b> <span></span>';
      el.children[0].textContent = LOG[i][0] + ' ';
      el.children[1].textContent = LOG[i][1];
      logBox.append(el);
      while (logBox.children.length > 6) logBox.firstElementChild.remove();
      return { el, msg: el.children[2] };
    }
    function reset() {
      nodes.forEach(n => n.classList.remove('is-active', 'is-done'));
      gsap.set(fills, { scaleY: 0 });
      times.forEach(t => {
        t.textContent = '—';
      });
      logBox.textContent = '';
    }
    function showFinal() {
      reset();
      nodes.forEach(n => n.classList.add('is-done'));
      gsap.set(fills, { scaleY: 1 });
      times.forEach((t, i) => {
        t.textContent = T[i].toFixed(2) + 's';
      });
      LOG.forEach((l, i) => {
        addLine(i).msg.textContent = l[2];
      });
    }

    const tl = gsap.timeline({ repeat: -1, paused: true, onRepeat: reset });
    nodes.forEach((n, i) => {
      let line;
      const typed = { n: 0 };
      const clock = { v: i ? T[i - 1] : 0 };
      const msg = LOG[i][2];
      tl.call(
        () => {
          n.classList.add('is-active');
          line = addLine(i);
          line.el.classList.add('is-typing');
        },
        null,
        '+=0.12'
      )
        .fromTo(
          typed,
          { n: 0 },
          {
            n: msg.length,
            duration: 0.5,
            ease: 'none',
            immediateRender: false,
            onUpdate: () => {
              line.msg.textContent = msg.slice(0, Math.round(typed.n));
            }
          }
        )
        .fromTo(
          clock,
          { v: i ? T[i - 1] : 0 },
          {
            v: T[i],
            duration: 0.5,
            ease: 'power1.out',
            immediateRender: false,
            onUpdate: () => {
              times[i].textContent = clock.v.toFixed(2) + 's';
            }
          },
          '<'
        )
        .call(
          () => {
            n.classList.replace('is-active', 'is-done');
            line.el.classList.remove('is-typing');
          },
          null,
          '+=0.15'
        );
      if (fills[i])
        tl.fromTo(fills[i], { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: 'power2.inOut', immediateRender: false });
    });
    tl.to({}, { duration: 2 }); // hold the finished run, then loop

    // Only run while the window is on screen.
    let allowed = false;
    let visible = true;
    const sync = () => (allowed && visible ? tl.play() : tl.pause());
    ScrollTrigger.create({
      trigger: win,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: s => {
        visible = s.isActive;
        sync();
      }
    });

    return {
      start() {
        if (RM) return showFinal();
        allowed = true;
        reset();
        sync();
      }
    };
  })();

  // 3D tilt toward the cursor (desktop, fine pointer, motion allowed).
  mm.add(`${DESKTOP} and (pointer: fine) and (prefers-reduced-motion: no-preference)`, () => {
    const hero = $('.hero');
    const box = $('.hero-visual');
    const win = $('#heroWin');
    const MAX = 8;
    let tx = 0,
      ty = 0,
      cx = 0,
      cy = 0;
    const move = e => {
      const r = box.getBoundingClientRect();
      const nx = gsap.utils.clamp(-1, 1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2));
      const ny = gsap.utils.clamp(-1, 1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2));
      ty = nx * MAX;
      tx = -ny * MAX;
    };
    const leave = () => {
      tx = 0;
      ty = 0;
    };
    const tick = () => {
      if (Math.abs(tx - cx) < 0.01 && Math.abs(ty - cy) < 0.01) return; // settled: no writes
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      win.style.transform = `rotateX(${cx.toFixed(3)}deg) rotateY(${cy.toFixed(3)}deg)`;
    };
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerleave', leave);
    gsap.ticker.add(tick);
    return () => {
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      gsap.ticker.remove(tick);
      win.style.transform = '';
    };
  });

  /* ==========================================================================
     WATER STREAM: one path through every section, poured to scroll
     ========================================================================== */
  (() => {
    const layer = $('.stream-layer');
    const svg = $('.stream', layer);
    const core = $('#streamPath');
    const cvs = $('.stream-canvas');
    const ctx = cvs.getContext('2d');
    const btn = $('#ctaBtn');
    const cards = $$('.feat-grid .card');
    const HEAD_AT = 0.62; // the water front sits 62% down the viewport
    const ACC = getComputedStyle(root).getPropertyValue('--accent-rgb').trim(); // re-themes with the CSS variables
    let L = 0,
      n = 0,
      SW = 34,
      ys,
      xs,
      boxes = [],
      built = false,
      arrived = false,
      headLen = 0,
      vw = 0,
      vh = 0,
      dpr = 1;

    // Waterfall look: many strands spread across a wide sheet, each rippling at its own pace.
    // lane: position across the sheet (-1 left edge … 1 right edge); amp px; freq per px; speed rad/s; width; alpha.
    const STRANDS = Array.from({ length: 11 }, (_, k) => ({
      lane: -0.9 + (1.8 * k) / 10,
      amp: 1.5 + ((k * 7) % 5) * 0.7,
      freq: 0.011 + ((k * 3) % 7) * 0.004,
      speed: 2 + ((k * 5) % 6) * 0.55,
      phase: k * 1.7,
      w: k % 3 === 0 ? 2.4 : k % 3 === 1 ? 1.4 : 1,
      a: 0.35 + ((k * 4) % 5) * 0.11
    }));
    const DROPS = Array.from({ length: 60 }, () => ({ s: -1, v: 0, r: 0, j: 0, lane: 0 })); // droplets riding the falls
    const SPRAY = Array.from({ length: 22 }, () => ({ life: 1, x: 0, y: 0, vx: 0, vy: 0, r: 0 })); // splash at the front

    // Document position, ignoring transforms (entrance animations, tilt).
    const docTop = el => {
      let y = 0;
      for (; el; el = el.offsetParent) y += el.offsetTop;
      return y;
    };
    const docLeft = el => {
      let x = 0;
      for (; el; el = el.offsetParent) x += el.offsetLeft;
      return x;
    };

    // The stops the water passes through, top to bottom.
    function anchors() {
      const vh = innerHeight;
      const mob = !isDesktop();
      const X = x => (mob ? 14 : x); // mobile: run down the left edge
      const cx = root.clientWidth / 2;
      const win = $('#heroWin'),
        how = $('#how'),
        grid = $('.feat-grid'),
        track = $('.day-track'),
        rail = $('.day-rail'),
        meterTrack = $('.meter-track'),
        faq = $('.faq-list');
      const railX = docLeft(rail) + 0.5,
        trackTop = docTop(track),
        inset = mob ? 0 : vh * 0.25;
      return [
        [X(docLeft(win) + win.offsetWidth / 2), docTop(win) + win.offsetHeight], // out of the hero window
        [X(cx), docTop(how) + (mob ? 0 : vh / 2)], // into the plate ring (pinned at viewport centre)
        [X(cx), docTop(how) + how.offsetHeight],
        [X(cx), docTop(grid) + grid.offsetHeight], // behind the feature grid
        [X(railX), trackTop + inset], // along the day timeline
        [X(railX), trackTop + track.offsetHeight - inset],
        [X(docLeft(meterTrack)), docTop(meterTrack) + 3], // into the pricing meter
        [X(docLeft(faq) + 1), docTop(faq)], // down the FAQ marker line
        [X(docLeft(faq) + 1), docTop(faq) + faq.offsetHeight],
        [docLeft(btn) + btn.offsetWidth / 2, docTop(btn)] // into the final button
      ];
    }

    function build() {
      const W = root.clientWidth,
        H = layer.offsetHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);

      // Vertical runs joined by short S-curves just before each stop.
      const pts = anchors();
      let [ax, ay] = pts[0];
      let d = `M${ax.toFixed(1)} ${ay.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const [bx, by] = pts[i];
        if (by <= ay + 1) continue; // keep the path monotonic in y (needed for lookup below)
        if (Math.abs(bx - ax) < 1) d += ` L${ax.toFixed(1)} ${by.toFixed(1)}`;
        else {
          const T = Math.min(260, (by - ay) * 0.9),
            sy = by - T;
          d += ` L${ax.toFixed(1)} ${sy.toFixed(1)} C${ax.toFixed(1)} ${(sy + T * 0.6).toFixed(1)} ${bx.toFixed(1)} ${(by - T * 0.6).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
          ax = bx;
        }
        ay = by;
      }
      core.setAttribute('d', d);

      // Sample the path once (every ~5px): scroll → length is a binary search, drawing is a polyline.
      L = core.getTotalLength();
      n = Math.max(2, Math.ceil(L / 5));
      ys = new Float64Array(n + 1);
      xs = new Float64Array(n + 1);
      for (let i = 0; i <= n; i++) {
        const p = core.getPointAtLength((i / n) * L);
        xs[i] = p.x;
        ys[i] = p.y;
      }

      // Canvas matches the viewport (DPR capped at 2 to keep fill cost flat on dense screens).
      SW = isDesktop() ? 34 : 16; // full width of the falls, px (mobile stays inside the left lane)
      vw = root.clientWidth;
      vh = innerHeight;
      dpr = Math.min(1.5, devicePixelRatio || 1); // capped: fill cost grows with dpr², 1.5 still looks crisp
      cvs.width = Math.round(vw * dpr);
      cvs.height = Math.round(vh * dpr);

      boxes = cards.map(el => ({ el, top: docTop(el), bottom: docTop(el) + el.offsetHeight }));
      built = true;
      update();
      draw(lastT);
    }

    function lengthAt(y) {
      if (y <= ys[0]) return 0;
      if (y >= ys[n]) return L;
      let lo = 0,
        hi = n;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (ys[m] < y) lo = m;
        else hi = m;
      }
      const f = (y - ys[lo]) / (ys[hi] - ys[lo] || 1);
      return ((lo + f) / n) * L;
    }

    // Scroll state: where the water front is, which cards it lights, whether it reached the button.
    function update() {
      if (!built) return;
      const target = scrollY + innerHeight * HEAD_AT;
      headLen = RM ? L : lengthAt(target);

      if (!RM) for (const b of boxes) b.el.classList.toggle('is-lit', target > b.top - 30 && target < b.bottom + 60);

      // The final button glows once when the water arrives (re-arms after scrolling back up).
      if (headLen >= L - 2) {
        if (!arrived) {
          arrived = true;
          btn.classList.remove('is-charged');
          void btn.offsetWidth;
          btn.classList.add('is-charged');
        }
      } else if (headLen < L - 300 && arrived) {
        arrived = false;
        btn.classList.remove('is-charged');
      }
    }

    // One frame of water: only the stretch inside the viewport is drawn.
    let lastT = 0,
      lastDrawn = '',
      blank = false;
    function draw(t) {
      const dt = Math.min(0.05, Math.max(0, t - lastT)); // seconds, clamped after tab switches
      lastT = t;
      if (!built) return;
      const sy = lenis ? lenis.animatedScroll : scrollY,
        k1 = (headLen / L) * n; // no scrollY read: it forced a layout every frame
      if (RM) {
        const key = sy + '|' + vw + '|' + vh;
        if (key === lastDrawn) return;
        lastDrawn = key;
      } // static: redraw on scroll only
      const i0 = Math.max(0, Math.floor((lengthAt(sy - 40) / L) * n));
      const i1 = Math.min(n, Math.ceil(Math.min(k1, (lengthAt(sy + vh + 40) / L) * n)));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (headLen <= 0 || i1 <= i0) {
        // nothing on screen: clear once, then skip frames until it is
        if (!blank) {
          ctx.clearRect(0, 0, vw, vh);
          blank = true;
        }
        return;
      }
      blank = false;
      ctx.clearRect(0, 0, vw, vh);
      const headY = ys[Math.min(n, Math.round(k1))];
      const W = SW,
        half = W / 2;
      // Full width almost at once; only a short narrowing where the water lands at the front.
      const taper = i =>
        (RM || headLen >= L - 1 ? 1 : Math.min(1, Math.max(0.45, (headY - ys[i]) / 90))) * Math.min(1, 0.75 + i / 40);
      const wave = (S, i) => (RM ? 0 : Math.sin(ys[i] * S.freq - t * S.speed + S.phase) * S.amp);
      const strandX = (S, i) => xs[i] + (S.lane * half + wave(S, i)) * taper(i);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Points every 2 samples (~10px): the shortest ripple spans ~180px, so the curve looks the same at half the work.
      const STEP = 2;
      const idx = fn => {
        for (let i = i0; i < i1; i += STEP) fn(i);
        fn(i1);
      };
      const pass = (w, style, xAt) => {
        ctx.beginPath();
        idx(i => {
          const x = xAt(i),
            y = ys[i] - sy;
          i === i0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.lineWidth = w;
        ctx.strokeStyle = style;
        ctx.stroke();
      };
      // A filled band whose edges wobble and narrow with the taper: the sheet of water itself.
      const band = (hw, style, wob) => {
        ctx.beginPath();
        idx(i => {
          const e = (hw + (RM ? 0 : Math.sin(ys[i] * 0.03 - t * 3.4) * wob)) * taper(i);
          i === i0 ? ctx.moveTo(xs[i] - e, ys[i] - sy) : ctx.lineTo(xs[i] - e, ys[i] - sy);
        });
        for (let i = i1; i >= i0; i -= STEP) {
          const e = (hw + (RM ? 0 : Math.sin(ys[i] * 0.027 - t * 2.9 + 2) * wob)) * taper(i);
          ctx.lineTo(xs[i] + e, ys[i] - sy);
        }
        ctx.closePath();
        ctx.fillStyle = style;
        ctx.fill();
      };

      // 1) the sheet: wide faint glow → body → brighter core
      band(half * 2.6, `rgba(${ACC},.025)`, 5);
      band(half * 2, `rgba(${ACC},.03)`, 4);
      band(half * 1.6, `rgba(${ACC},.035)`, 3); // stacked faint layers = soft edge
      band(half * 1.25, `rgba(${ACC},.13)`, 2.5);
      band(half * 0.85, `rgba(${ACC},.2)`, 1.5);
      ctx.globalCompositeOperation = 'lighter';
      // 2) strands of water running side by side, rippling against each other
      STRANDS.forEach((S, k) => {
        if (SW < 30 && k % 2) return;
        pass(S.w, `rgba(${ACC},${S.a})`, i => strandX(S, i));
      }); // mobile: 6 strands in the narrow lane
      // 3) the current: white streaks pouring down several strands (dash pinned to path length, so scrolling doesn't drag it)
      if (!RM) {
        const s0 = (i0 / n) * L;
        [
          [0, 30, 80, 190, 2.2, 0.5],
          [3, 14, 50, 260, 1.6, 0.55],
          [6, 40, 110, 160, 2.4, 0.45],
          [8, 6, 34, 300, 1.2, 0.6],
          [10, 22, 66, 220, 1.6, 0.45]
        ].forEach(([k, on, off, v, w, a]) => {
          if (SW < 30 && k % 2) return;
          ctx.setLineDash([on, off]);
          ctx.lineDashOffset = s0 - t * v - k * 37;
          pass(w, `rgba(255,255,255,${a})`, i => strandX(STRANDS[k], i));
        });
        ctx.setLineDash([]);

        // 4) droplets tumbling down inside and just outside the sheet
        const sMin = (i0 / n) * L,
          sMax = Math.min(headLen, (i1 / n) * L);
        const nDrops = SW < 30 ? 30 : DROPS.length; // mobile: half the droplets
        for (let d = 0; d < nDrops; d++) {
          const D = DROPS[d];
          if (D.s < sMin || D.s > sMax) {
            D.s = sMin + Math.random() * (sMax - sMin);
            D.v = 200 + Math.random() * 260;
            D.r = 0.6 + Math.random() * 1.3;
            D.j = Math.random() * 6.28;
            D.lane = (Math.random() * 2 - 1) * 1.25;
          }
          D.s += D.v * dt;
          const i = Math.min(n, Math.round((D.s / L) * n)),
            tp = taper(i);
          const x = xs[i] + (D.lane * half + Math.sin(t * 7 + D.j) * 2.5) * tp,
            y = ys[i] - sy;
          ctx.fillStyle = `rgba(255,255,255,${(0.25 + 0.45 * tp) * (Math.abs(D.lane) > 1 ? 0.6 : 1)})`;
          ctx.beginPath();
          ctx.arc(x, y, D.r, 0, 6.283);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';

      // 5) the falling front: a glowing splash with spray thrown out sideways
      if (!RM && headLen < L - 1 && k1 <= i1 + 1) {
        const i = Math.min(n, Math.round(k1)),
          x = xs[i],
          y = ys[i] - sy,
          pulse = 1 + Math.sin(t * 5) * 0.1,
          R = (W + 14) * pulse;
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, `rgba(${ACC},.7)`);
        g.addColorStop(1, `rgba(${ACC},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, 6.283);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath();
        ctx.ellipse(x, y, W * 0.16 * pulse + 2, 4.5 * pulse, 0, 0, 6.283);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        for (const P of SPRAY) {
          P.life += dt * 1.6;
          if (P.life >= 1) {
            P.life = Math.random() * 0.3;
            P.x = 0;
            P.y = 0;
            P.vx = (Math.random() * 2 - 1) * (W * 3 + 30);
            P.vy = 10 + Math.random() * 40;
            P.r = 0.6 + Math.random() * 1.2;
          }
          P.vx *= 1 - 2.5 * dt;
          P.vy += 160 * dt;
          P.x += P.vx * dt;
          P.y += P.vy * dt; // mist drifting out and down
          ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - P.life)})`;
          ctx.beginPath();
          ctx.arc(x + P.x, y + P.y, P.r, 0, 6.283);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    gsap.ticker.add(t => draw(t)); // after Lenis in the ticker, so it draws this frame's scroll position

    ScrollTrigger.addEventListener('refresh', build);
    // Any height change (FAQ, mobile plate, fonts): re-measure triggers and redraw the path.
    let t;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => {
        ScrollTrigger.refresh();
        build();
      }, 150);
    }).observe(document.body);
    addEventListener('scroll', update, { passive: true });
  })();

  /* ==========================================================================
     LOGO PLATE: ring → panel → ring, scrubbed to scroll
     ========================================================================== */
  const how = $('#how');
  const plate = $('#plate');
  const plateBtn = $('.plate-toggle');

  mm.add({ desk: DESKTOP, rm: '(prefers-reduced-motion: reduce)' }, ctx => {
    const { desk, rm } = ctx.conditions;

    if (!desk) {
      // mobile: a plain card, revealed like every other section
      plate.setAttribute('data-reveal', '');
      return () => plate.removeAttribute('data-reveal');
    }
    if (rm) {
      // reduced motion: the plate is simply open
      how.classList.add('is-static');
      return () => how.classList.remove('is-static');
    }

    const pin = $('.plate-pin', how);
    const ring = $('.plate-ring', how);
    const cap = $('.plate-caption', how);
    const items = $$('[data-plate-item]', plate);
    const r = () => ring.offsetWidth / 2;
    const circle = () => {
      const w = plate.offsetWidth,
        h = plate.offsetHeight,
        R = r();
      return `inset(${h / 2 - R}px ${w / 2 - R}px ${h / 2 - R}px ${w / 2 - R}px round ${R}px)`;
    };
    const pill = () => {
      const h = plate.offsetHeight,
        R = r();
      return `inset(${h / 2 - R}px 0px ${h / 2 - R}px 0px round ${R}px)`;
    };
    const full = 'inset(0px 0px 0px 0px round 28px)';

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: '+=260%',
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
        onToggle: s => how.classList.toggle('is-playing', s.isActive)
      }
    });
    tl.to(ring, { scale: 1.06, duration: 0.4, ease: 'power1.inOut' }, 0)
      .to(cap, { opacity: 0, filter: 'blur(6px)', duration: 0.3 }, 0.2)
      // unfold: circle → horizontal pill → full panel (two mechanical stages)
      .fromTo(plate, { clipPath: circle }, { clipPath: pill, duration: 0.8, ease: 'power3.inOut' }, 0.4)
      .to(ring, { opacity: 0, scale: 1, duration: 0.4 }, 0.55)
      .to(plate, { clipPath: full, duration: 0.8, ease: 'power3.inOut' }, 1.2)
      .fromTo(
        items,
        { opacity: 0, y: 24, filter: 'blur(12px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, stagger: 0.12, ease: 'power2.out' },
        1.6
      )
      .to({}, { duration: 0.9 }) // hold open
      // fold back: contents out → pill → circle → ring shrinks away down the stream
      .to(items, { opacity: 0, y: -12, filter: 'blur(10px)', duration: 0.45, stagger: 0.05, ease: 'power2.out' })
      .to(plate, { clipPath: pill, duration: 0.7, ease: 'power3.inOut' }, '>-0.1')
      .to(plate, { clipPath: circle, duration: 0.7, ease: 'power3.inOut' })
      .to(ring, { opacity: 1, duration: 0.3 }, '<0.35')
      .to([ring, plate], { scale: 0.22, duration: 0.7, ease: 'power3.inOut' })
      .to([ring, plate], { opacity: 0, duration: 0.25 }, '>-0.25');
  });

  // Mobile expand/collapse.
  plateBtn.addEventListener('click', () => {
    const open = !how.classList.contains('is-open');
    how.classList.toggle('is-open', open);
    how.classList.toggle('is-playing', open);
    plateBtn.setAttribute('aria-expanded', String(open));
    plateBtn.textContent = open ? 'Hide the three steps' : 'Show the three steps';
  });

  /* ---------- Features: micro-animations only while visible ---------- */
  ScrollTrigger.create({
    trigger: '.feat-grid',
    start: 'top bottom',
    end: 'bottom top',
    toggleClass: { targets: '.feat-grid', className: 'is-playing' }
  });

  /* ==========================================================================
     A TUESDAY WITH LOOPWRIGHT: sticky timeline drives the dashboard
     ========================================================================== */
  (() => {
    const tabs = $$('.day-tab');
    const dash = $('#dash');
    const clock = $('.dash-clock');
    const feed = $('.feed');
    const num = { runs: $('[data-stat="runs"]'), hours: $('[data-stat="hours"]'), rate: $('[data-stat="rate"]') };
    const clipRect = $('.chart-clip');
    const nowLine = $('.chart-now');

    // Example data: runs per hour, 07:00 → 19:00
    const DATA = [30, 90, 260, 410, 470, 430, 360, 400, 450, 380, 290, 170, 80];
    const P = DATA.map((v, i) => [(i / (DATA.length - 1)) * 600, 172 - (v / 480) * 150]);
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1],
        [x1, y1] = P[i],
        mx = (x0 + x1) / 2;
      d += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`;
    }
    $('.chart-line').setAttribute('d', d);
    $('.chart-area').setAttribute('d', `${d} L600 180 L0 180 Z`);
    gsap.set(clipRect, { scaleX: 0, transformOrigin: '0% 0%' });

    // f = how far through the 07–19 day the clock is (drives the chart).
    const STAGES = [
      {
        clock: '09:14',
        runs: 1284,
        hours: 38.5,
        rate: 99.4,
        f: 0.186,
        pool: [
          ['ok', 'refund-flow', 'order #48213 · €64.00 refunded'],
          ['ok', 'invoice-sync', '14 invoices → ledger'],
          ['ok', 'lead-router', 'Pine & Pallet → EMEA queue'],
          ['ok', 'refund-flow', 'order #48231 · €18.50 refunded'],
          ['ok', 'kyc-check', 'new merchant · 3 documents verified'],
          ['ok', 'invoice-sync', '9 invoices → ledger']
        ]
      },
      {
        clock: '11:30',
        runs: 4912,
        hours: 41.2,
        rate: 99.5,
        f: 0.375,
        pool: [
          ['wait', 'vendor-payout', '€2,180 · waiting for approval'],
          ['ok', 'vendor-payout', '€2,180 · approved by M. Rahn'],
          ['ok', 'refund-flow', 'order #48307 · €129.00 refunded'],
          ['ok', 'lead-router', 'Okafor Studio → SMB queue'],
          ['ok', 'contract-intake', 'NDA countersigned and filed'],
          ['ok', 'stock-alert', 'SKU 2231 low → reorder placed']
        ]
      },
      {
        clock: '14:05',
        runs: 8630,
        hours: 43.9,
        rate: 99.3,
        f: 0.59,
        pool: [
          ['retry', 'carrier-sync', 'timeout · retry 1 of 5'],
          ['retry', 'carrier-sync', 'timeout · retry 2 of 5'],
          ['ok', 'carrier-sync', '212 tracking updates · recovered'],
          ['ok', 'refund-flow', 'order #48392 · €42.00 refunded'],
          ['ok', 'invoice-sync', '22 invoices → ledger'],
          ['ok', 'lead-router', 'Hartwell Bikes → EMEA queue']
        ]
      },
      {
        clock: '17:40',
        runs: 12407,
        hours: 46.8,
        rate: 99.4,
        f: 0.889,
        pool: [
          ['ok', 'close-books', '1,204 entries reconciled'],
          ['ok', 'daily-digest', 'sent to 12 managers'],
          ['ok', 'refund-flow', 'order #48455 · €75.90 refunded'],
          ['ok', 'payroll-prep', 'timesheets locked for review'],
          ['ok', 'invoice-sync', '31 invoices → ledger'],
          ['ok', 'audit-export', 'audit log archived']
        ]
      }
    ];

    let keyNav = false; // true while an arrow key drives the tabs: keyboard changes snap, they don't animate
    let stage = -1,
      pending = 0,
      started = false,
      poolIdx = 0,
      secs = 0,
      liveRuns = 0,
      timer = null;
    const counters = new Map();

    function countTo(el, to, dec = 0, suffix = '') {
      let o = counters.get(el);
      if (!o) counters.set(el, (o = { v: 0 }));
      const paint = () => {
        el.textContent = (dec ? o.v.toFixed(dec) : fmt.format(Math.round(o.v))) + suffix;
      };
      if (RM || keyNav) {
        gsap.killTweensOf(o);
        o.v = to;
        paint();
        return;
      }
      gsap.to(o, { v: to, duration: 1.2, ease: EASE, overwrite: true, onUpdate: paint });
    }
    const hms = s => [s / 3600, (s / 60) % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');

    function addRow(animate) {
      const s = STAGES[stage];
      const [st, wf, detail] = s.pool[poolIdx++ % s.pool.length];
      secs += 3 + Math.floor(Math.random() * 9);
      const li = document.createElement('li');
      li.className = 'row';
      li.innerHTML = `<span class="st st-${st}"></span><span class="row-main"><b></b><span></span></span><span class="row-time"></span>`;
      li.querySelector('b').textContent = wf;
      li.querySelector('.row-main span').textContent = detail;
      li.querySelector('.row-time').textContent = hms(secs);
      feed.prepend(li);
      while (feed.children.length > 7) feed.lastElementChild.remove();
      if (animate && !RM) {
        gsap.fromTo(feed, { y: -40 }, { y: 0, duration: 0.7, ease: EASE, overwrite: true });
        gsap.fromTo(
          li,
          { opacity: 0, filter: 'blur(8px)' },
          { opacity: 1, filter: 'blur(0px)', duration: 0.7, ease: EASE, clearProps: 'filter' }
        );
        liveRuns += 1 + Math.floor(Math.random() * 3); // runs keep ticking up while you watch
        countTo(num.runs, liveRuns);
      }
    }

    function setStage(i) {
      if (i === stage) return;
      stage = i;
      const s = STAGES[i];
      tabs.forEach((t, j) => {
        t.setAttribute('aria-selected', String(j === i));
        t.tabIndex = j === i ? 0 : -1;
      });
      dash.setAttribute('aria-labelledby', tabs[i].id);
      swapText(clock, `Tuesday, ${s.clock}.`, keyNav);
      liveRuns = s.runs;
      countTo(num.runs, s.runs);
      countTo(num.hours, s.hours, 1);
      countTo(num.rate, s.rate, 1, '%');
      const dur = RM || keyNav ? 0 : 1.4;
      gsap.to(clipRect, { scaleX: s.f, duration: dur, ease: EASE, overwrite: true });
      gsap.to(nowLine, { x: s.f * 600, duration: dur, ease: EASE, overwrite: true });
      const [h, m] = s.clock.split(':');
      secs = h * 3600 + m * 60;
      poolIdx = 0;
      const fresh = feed.children.length === 0;
      for (let k = 0; k < (fresh ? 5 : 2); k++) addRow(!fresh && !keyNav && k === 1);
    }

    const go = i => {
      pending = i;
      if (started) setStage(i);
    };

    // First time the section shows: count up from zero and start the live feed.
    ScrollTrigger.create({
      trigger: '#day',
      start: 'top 70%',
      end: 'bottom top',
      onToggle: s => {
        if (s.isActive && !started) {
          started = true;
          setStage(pending);
        }
        clearInterval(timer);
        if (s.isActive && !RM) timer = setInterval(() => addRow(true), 1500);
      }
    });

    // Desktop: scroll position picks the moment; clicking a time scrolls there.
    mm.add(DESKTOP, () => {
      const st = ScrollTrigger.create({
        trigger: '.day-track',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: s => go(Math.min(3, Math.floor(s.progress * 4)))
      });
      const click = e =>
        scrollToY(st.start + ((tabs.indexOf(e.currentTarget) + 0.5) / 4) * (st.end - st.start), keyNav);
      tabs.forEach(t => t.addEventListener('click', click));
      return () => tabs.forEach(t => t.removeEventListener('click', click));
    });
    // Mobile: plain tabs.
    mm.add('(max-width: 899px)', () => {
      const click = e => go(tabs.indexOf(e.currentTarget));
      tabs.forEach(t => t.addEventListener('click', click));
      return () => tabs.forEach(t => t.removeEventListener('click', click));
    });
    // Arrow keys move between tabs (ARIA tabs pattern).
    $('.day-timeline').addEventListener('keydown', e => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const i = (tabs.indexOf(document.activeElement) + dir + tabs.length) % tabs.length;
      keyNav = true;
      tabs[i].focus();
      tabs[i].click();
      ScrollTrigger.update(); // apply the jumped scroll position while keyNav is still set
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          keyNav = false;
        })
      );
    });
  })();

  /* ==========================================================================
     PRICING: logarithmic meter, 1k → 1M runs
     ========================================================================== */
  (() => {
    const meter = $('#meter');
    const track = $('.meter-track', meter);
    const fill = $('.meter-fill', meter);
    const handle = $('.meter-handle', meter);
    const knob = $('i', handle);
    const runsEl = $('.meter-runs');
    const tierEl = $('.tier');
    const priceEl = $('.price-num');
    const noteEl = $('.price-note');
    const feats = $$('.plan-feats li');
    const tierLabels = $$('.meter-tiers span');
    const sw = $('.switch');
    const billM = $('#bill-m'),
      billY = $('#bill-y');

    // Price = tier base + per-1k overage above the tier's floor. A tier starts AT its boundary.
    const TIERS = [
      {
        name: 'Starter',
        min: 1e3,
        max: 1e4,
        base: 29,
        per: 3,
        feats: ['Up to 10k runs', '5 active workflows', '200+ integrations', '7-day run history', 'Community support']
      },
      {
        name: 'Growth',
        min: 1e4,
        max: 1e5,
        base: 99,
        per: 1.2,
        feats: [
          'Up to 100k runs',
          'Unlimited workflows',
          'Human-in-the-loop approvals',
          '30-day run history',
          'Email support'
        ]
      },
      {
        name: 'Scale',
        min: 1e5,
        max: 5e5,
        base: 349,
        per: 0.6,
        feats: [
          'Up to 500k runs',
          'Version control & rollbacks',
          'Audit log export',
          '1-year run history',
          'Priority support'
        ]
      },
      {
        name: 'Enterprise',
        min: 5e5,
        max: Infinity,
        base: 790,
        per: 0.4,
        feats: [
          '1M+ runs at volume pricing',
          'SSO & SCIM provisioning',
          'Dedicated region',
          'Custom data retention',
          'Named solutions engineer'
        ]
      }
    ];
    const tOf = r => (Math.log10(r) - 3) / 3;
    const SNAPS = [1e4, 1e5, 5e5].map(tOf);
    const runsAt = t => {
      const r = 10 ** (3 + 3 * t);
      const step = r < 1e4 ? 100 : r < 1e5 ? 1000 : 5000;
      return Math.min(1e6, Math.max(1e3, Math.round(r / step) * step));
    };
    const tierFor = r => TIERS.find(T => r < T.max);
    const priceFor = (r, yearly) => {
      const T = tierFor(r);
      return Math.round((T.base + (Math.max(0, r - T.min) / 1000) * T.per) * (yearly ? 0.8 : 1));
    };

    // Self-check of the pricing maths (shows in the console only if wrong).
    console.assert(
      priceFor(1e3) === 29 &&
        priceFor(1e4) === 99 &&
        priceFor(1e6) === 990 &&
        priceFor(25000, true) === 94 &&
        tierFor(1e6).name === 'Enterprise',
      'pricing maths'
    );

    let t = tOf(25000),
      yearly = false,
      tier = null,
      w = track.offsetWidth,
      dragging = false;
    const shown = { v: 0 };
    const snapper = { t: 0 };
    const paintPrice = () => {
      priceEl.textContent = fmt.format(Math.round(shown.v));
    };

    function render(animate = true) {
      t = Math.min(1, Math.max(0, t));
      const r = runsAt(t),
        T = tierFor(r),
        p = priceFor(r, yearly);
      handle.style.transform = `translateX(${(t * w).toFixed(2)}px)`;
      fill.style.transform = `scaleX(${t.toFixed(4)})`;
      runsEl.textContent = fmt.format(r) + (r >= 1e6 ? '+' : '');
      if (T !== tier) {
        const first = !tier;
        tier = T;
        tierLabels.forEach((s, i) => s.classList.toggle('is-on', TIERS[i] === T));
        if (first || RM || !animate) {
          swapText(tierEl, T.name, true);
          feats.forEach((li, i) => {
            li.textContent = T.feats[i];
          });
        } else {
          swapText(tierEl, T.name);
          feats.forEach((li, i) => {
            li.textContent = T.feats[i];
          });
          gsap.fromTo(
            feats,
            { opacity: 0, x: -6, filter: 'blur(6px)' },
            {
              opacity: 1,
              x: 0,
              filter: 'blur(0px)',
              duration: 0.45,
              stagger: 0.04,
              ease: EASE,
              overwrite: true,
              clearProps: 'filter,transform'
            }
          );
        }
      }
      // While dragging, the price follows the knob 1:1; it only counts up for the yearly toggle and snaps.
      if (animate && !RM && !dragging)
        gsap.to(shown, { v: p, duration: 0.6, ease: EASE, overwrite: true, onUpdate: paintPrice });
      else {
        gsap.killTweensOf(shown);
        shown.v = p;
        paintPrice();
      }
      handle.setAttribute('aria-valuenow', String(Math.round(t * 100)));
      handle.setAttribute(
        'aria-valuetext',
        `${fmt.format(r)} runs per month, ${T.name} plan, €${fmt.format(p)} per month${yearly ? ', billed yearly' : ''}`
      );
    }

    // Snap to a tier boundary when released close to it, with a tiny mechanical settle.
    function snap() {
      const target = SNAPS.find(s => Math.abs(s - t) < 0.03);
      if (target === undefined) return;
      if (RM) {
        t = target;
        render(false);
        return;
      }
      snapper.t = t;
      gsap.to(snapper, {
        t: target,
        duration: 0.22,
        ease: 'power3.out',
        onUpdate: () => {
          t = snapper.t;
          render();
        },
        onComplete: () =>
          gsap.fromTo(knob, { scale: 0.95 }, { scale: 1, duration: 0.2, ease: 'power3.out', clearProps: 'transform' })
      });
    }

    const fromX = x => {
      const r = track.getBoundingClientRect();
      t = (x - r.left) / r.width;
      render();
    };
    meter.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true;
      gsap.killTweensOf(snapper);
      meter.setPointerCapture(e.pointerId);
      meter.classList.add('is-drag');
      handle.focus({ preventScroll: true });
      fromX(e.clientX);
    });
    meter.addEventListener('pointermove', e => {
      if (dragging) fromX(e.clientX);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      meter.classList.remove('is-drag');
      snap();
    };
    meter.addEventListener('pointerup', end);
    meter.addEventListener('pointercancel', end);

    handle.addEventListener('keydown', e => {
      const step = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 }[
        e.key
      ];
      if (step !== undefined) t += step;
      else if (e.key === 'Home') t = 0;
      else if (e.key === 'End') t = 1;
      else return;
      e.preventDefault();
      render(false); // keyboard steps repeat fast: no animation
    });

    sw.addEventListener('click', () => {
      yearly = !yearly;
      sw.setAttribute('aria-checked', String(yearly));
      billM.classList.toggle('is-on', !yearly);
      billY.classList.toggle('is-on', yearly);
      noteEl.textContent = yearly ? 'Billed yearly · 20% off' : 'Billed monthly · cancel anytime';
      render();
    });

    new ResizeObserver(() => {
      w = track.offsetWidth;
      render(false);
    }).observe(track);
    billM.classList.add('is-on');
    render(false);
  })();

  /* ==========================================================================
     FAQ: one open at a time; lime line marks it
     ========================================================================== */
  $$('.faq-q').forEach(btn =>
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const open = !item.classList.contains('is-open');
      $$('.faq-item.is-open').forEach(i => {
        i.classList.remove('is-open');
        $('.faq-q', i).setAttribute('aria-expanded', 'false');
      });
      if (open) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    })
  );

  /* ==========================================================================
     PRELOADER → page. The ring counts to 100, then flies into the nav logo.
     ========================================================================== */
  let heroStarted = false;
  function heroIn(delay = 0) {
    if (heroStarted) return;
    heroStarted = true;
    reveal('[data-hero]', delay);
    gsap.delayedCall(delay + 0.5, heroFlow.start);
  }

  async function intro() {
    const pl = $('#preloader');
    if (RM || !root.classList.contains('is-loading')) {
      pl.remove();
      root.classList.remove('is-loading');
      return;
    }
    const quick = root.classList.contains('is-quick'); // repeat visit this session: ~0.5s
    lenis?.stop();

    const center = $('.pl-center', pl);
    const arc = $('.ring-arc', pl);
    const node = $('.ring-node', pl);
    const count = $('.pl-count', pl);
    const bg = $('.pl-bg', pl);
    const logo = $('.logo-mark');
    // The arc uses a non-scaling stroke, so dashes are in screen px: circumference = 2π·17 at the ring's rendered scale.
    const C = 2 * Math.PI * 17 * (center.offsetWidth / 40);
    arc.style.strokeDasharray = `${C} ${C}`;
    const o = { v: 0 };

    await gsap.to(o, {
      v: 100,
      duration: quick ? 0.15 : 1.6,
      ease: 'power2.inOut',
      onUpdate: () => {
        count.textContent = String(Math.round(o.v)).padStart(3, '0');
        arc.style.strokeDashoffset = (C * (1 - o.v / 100)).toFixed(2);
      }
    });
    await Promise.race([document.fonts.ready, wait(800)]); // never fold before fonts are in
    gsap.to(node, { opacity: 1, duration: 0.2 });
    await gsap.to(count, { opacity: 0, filter: 'blur(6px)', duration: quick ? 0.08 : 0.3, ease: 'power2.out' });

    // FLIP: measure both rings, then move + scale the big one onto the logo.
    const a = center.getBoundingClientRect();
    const b = logo.getBoundingClientRect();
    const fly = quick ? 0.3 : 0.95;
    gsap.to(bg, { opacity: 0, duration: fly * 0.9, ease: 'power2.inOut' });
    heroIn(quick ? 0 : fly * 0.35);
    await gsap.to(center, {
      x: b.left + b.width / 2 - (a.left + a.width / 2),
      y: b.top + b.height / 2 - (a.top + a.height / 2),
      scale: b.width / a.width,
      duration: fly,
      ease: 'expo.inOut'
    });

    root.classList.remove('is-loading'); // reveals the real logo exactly where the ring landed
    pl.remove();
    lenis?.start();
    try {
      sessionStorage.setItem('lw-seen', '1');
    } catch (e) {
      /* private mode */
    }
  }

  intro().then(() => {
    heroIn(0);
    // end: 'max' → anything already scrolled past (fast jumps, reloads) still resolves
    ScrollTrigger.batch('[data-reveal]', { start: 'top 90%', end: 'max', once: true, onEnter: els => reveal(els) });
    ScrollTrigger.refresh();
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
})();

import { ReactLenis, useLenis } from 'lenis/react';
import { useEffect, useRef } from 'react';
import { focusFrom, focusIn, gsap, reduceMotion, ScrollTrigger, useGSAP } from './motion.js';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Statement from './components/Statement.jsx';
import Work from './components/Work.jsx';
import Process from './components/Process.jsx';
import Pricing from './components/Pricing.jsx';
import Shops from './components/Shops.jsx';
import Quote from './components/Quote.jsx';
import Footer from './components/Footer.jsx';
import River from './components/River.jsx';

const easeOutExpo = t => (t === 1 ? 1 : 1 - 2 ** (-10 * t));

function Page({ home }) {
  // Lenis smooths the scroll; ScrollTrigger reads the smoothed position on every Lenis frame.
  const lenis = useLenis(ScrollTrigger.update);

  // Same-page links: Lenis scrolls to the target (it honours the CSS scroll-padding that clears the sticky header),
  // then the URL and keyboard focus follow, like a native anchor jump.
  useEffect(() => {
    const onClick = e => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      e.preventDefault();
      history.pushState(null, '', link.hash);
      if (lenis) lenis.scrollTo(target, { duration: 1.4, easing: easeOutExpo, userData: { goal: target } });
      else target.scrollIntoView();
      target.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [lenis]);

  // Deep links (a shared /#pricing, or a reload after a menu jump): the page renders after the browser's own jump
  // to the hash, so jump once the section exists.
  useEffect(() => {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { immediate: true });
    else if (reduceMotion) target.scrollIntoView();
  }, [lenis]);

  // Turning a phone, or a new window size, makes every section longer or shorter. Keep the reader's place: the same
  // section, as far through it. On a phone a new height alone is only the address bar or the keyboard.
  useEffect(() => {
    const fine = matchMedia('(pointer: fine)');
    const size = () => `${document.documentElement.clientWidth} ${fine.matches && innerHeight}`;
    const sections = document.querySelectorAll('main section, footer');
    let was = size();
    let place;
    // On every scroll, not once it ends: a phone can be turned before that.
    const note = () => {
      if (size() !== was) return;
      const mid = innerHeight / 2;
      for (const section of sections) {
        const { top, bottom, height } = section.getBoundingClientRect();
        if (top <= mid && bottom > mid) place = { section, through: (mid - top) / height };
      }
    };
    const keep = () => {
      if (size() === was) return;
      was = size();
      if (!place) return;
      const { top, height } = place.section.getBoundingClientRect();
      const y = scrollY + top + place.through * height - innerHeight / 2;
      if (lenis) {
        // A glide still under way aims into the old layout. One to a link's section ends there, any other ends here.
        const goal = lenis.isScrolling === 'smooth' && lenis.userData.goal;
        lenis.resize();
        lenis.scrollTo(goal || y, { immediate: true, force: true });
      } else scrollTo({ top: y, behavior: 'instant' });
    };
    addEventListener('scroll', note, { passive: true });
    ScrollTrigger.addEventListener('refresh', keep);
    return () => {
      removeEventListener('scroll', note);
      ScrollTrigger.removeEventListener('refresh', keep);
    };
  }, [lenis]);

  // Blocks marked data-reveal arrive once as they enter, in small staggered batches: into focus on home, rising on the
  // quote page.
  useGSAP(() => {
    if (reduceMotion) return;
    // Skip blocks that are display: none at this size: GSAP forces a page layout for each, and leaving them alone means
    // they simply show if a resize brings them in.
    const blocks = gsap.utils.toArray('[data-reveal]').filter(el => el.checkVisibility?.() ?? true);
    const waiting = new Set(blocks);
    gsap.set(blocks, home ? focusFrom() : { opacity: 0, y: 48 });
    ScrollTrigger.batch(blocks, {
      start: 'top 88%',
      once: true,
      onEnter: entered => {
        const batch = entered.filter(el => waiting.delete(el));
        if (!batch.length) return;
        if (home) focusIn(batch, { stagger: 0.06 });
        else gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.09 });
      }
    });
    // The Tab key can reach a block still below that line, as the browser scrolls no further than it has to. Then the
    // block is simply there.
    const onFocus = e => {
      const block = e.target.closest('[data-reveal]');
      if (waiting.delete(block)) gsap.set(block, { clearProps: 'all' });
    };
    addEventListener('focusin', onFocus);
    // Fonts change line lengths, so measure again once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => removeEventListener('focusin', onFocus);
  });

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header home={home} />
      <main id="main" tabIndex={-1}>
        {home ? (
          <>
            <Hero />
            <Statement />
            <Work />
            <Process />
            <Pricing />
            <Shops />
          </>
        ) : (
          <Quote />
        )}
      </main>
      <Footer home={home} />
      {home && <River />}
    </>
  );
}

// page: 'quote' for quote.html, anything else is the home page.
export default function App({ page }) {
  const home = page !== 'quote';
  const lenisRef = useRef(null);

  // GSAP's ticker drives Lenis, so smooth scrolling and every scroll animation share one frame clock. The scroll moves
  // first (the last argument), so everything drawn in a frame is drawn for where the page is in that frame.
  useEffect(() => {
    if (reduceMotion) return;
    const update = time => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update, false, true);
    gsap.ticker.lagSmoothing(0);
    return () => gsap.ticker.remove(update);
  }, []);

  return reduceMotion ? (
    <Page home={home} />
  ) : (
    <ReactLenis root ref={lenisRef} options={{ autoRaf: false, lerp: 0.09 }}>
      <Page home={home} />
    </ReactLenis>
  );
}

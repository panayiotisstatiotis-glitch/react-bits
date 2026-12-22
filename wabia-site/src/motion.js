import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { useLayoutEffect, useState } from 'react';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

// Read once at load. With reduced motion there is no Lenis and no scroll-driven animation: the page is static.
export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduceMotion) document.documentElement.classList.add('motion');

// The first visit in a browser session opens with a blue ring that becomes the logo (River.jsx). Return visits, deep
// links, landing mid-page, the other pages and reduced motion skip it. done resolves once the logo is in place.
const seen = () => {
  try {
    return sessionStorage.getItem('wabia:intro') !== null;
  } catch {
    return true; // no storage: never risk replaying it on every visit
  }
};
let finish;
export const intro = {
  plays: !document.body.dataset.page && !reduceMotion && !location.hash && scrollY === 0 && !seen(),
  done: new Promise(resolve => (finish = resolve)),
  finish: () => finish()
};
if (!intro.plays) finish();

export { gsap, ScrollTrigger, SplitText, useGSAP };

// Home arrivals come into focus: faded, a touch small and blurred, then sharp and in place, like a precise mechanism.
// The blur clears 0.1 s behind the move, and is half as strong below 1000px, where every blurred pixel costs more.
// What waits to arrive is see-through, never hidden: the Tab key and screen readers skip hidden things.
const home = !document.body.dataset.page;
export const wide = () => window.matchMedia('(min-width: 1000px)').matches;
export const focusFrom = () => ({ opacity: 0, scale: 0.97, filter: `blur(${wide() ? 12 : 6}px)` });
export const focusIn = (targets, { stagger = 0, ...vars } = {}) => {
  const { filter, ...from } = focusFrom();
  return gsap
    .timeline(vars)
    .fromTo(targets, from, { opacity: 1, scale: 1, duration: 0.7, ease: 'power4.out', stagger }, 0)
    .fromTo(
      targets,
      { filter },
      { filter: 'blur(0px)', duration: 0.8, ease: 'power4.out', stagger, clearProps: 'transform,filter' },
      0
    );
};

// A home headline settles letter by letter on wide screens, word by word below 1000px. The pieces are plain inline
// spans: inline blocks (and, in Chrome, inline divs) break the font's kerning and shift the letters, and undoing the
// split afterwards makes the line twitch.
export const settleTitle = (selector, vars) => {
  const chars = wide();
  const split = SplitText.create(selector, { type: chars ? 'words,chars' : 'words', tag: 'span' });
  const pieces = chars ? split.chars : split.words;
  gsap.set([...split.words, ...split.chars], { display: 'inline' });
  const stagger = chars ? Math.min(0.03, 0.6 / pieces.length) : 0.06;
  return focusIn(pieces, { stagger, ...vars });
};

// Plays a paused animation, once, as its trigger scrolls in. The trigger is a plain one: a one-shot trigger on a timeline
// is measured late, and on a page that opens scrolled past it, it removes itself while GSAP is still measuring the
// others, which breaks the page.
export const playOnce = (animation, trigger, start) =>
  ScrollTrigger.create({ trigger, start, once: true, onEnter: () => animation.play() });

// A section title arriving as it scrolls in: in focus on home, a plain fade-up on the quote page. Call inside useGSAP.
export const riseTitle = (selector, start) => {
  if (!home)
    return gsap.from(selector, {
      opacity: 0,
      y: 40,
      duration: 1.1,
      ease: 'power3.out',
      scrollTrigger: { trigger: selector, start, once: true }
    });
  playOnce(settleTitle(selector, { paused: true }), selector, start);
};

// A held scene is one window tall and hides the rest, so it only holds where everything in it fits. In a short window, or
// with longer words, the section is laid out down the page instead, as with reduced motion. fits: given the section laid
// out as held (.is-held), is there room?
export const useHeld = (ref, fits) => {
  const [held, setHeld] = useState(!reduceMotion);
  useLayoutEffect(() => {
    if (reduceMotion) return;
    const { classList } = ref.current;
    const check = () => {
      const y = scrollY;
      const was = classList.contains('is-held');
      classList.add('is-held');
      const now = classList.toggle('is-held', fits(ref.current));
      if (now === was && scrollY !== y) scrollTo(0, y); // measuring made the page shorter for a moment
      setHeld(now);
    };
    check();
    document.fonts.ready.then(check);
    addEventListener('resize', check);
    return () => removeEventListener('resize', check);
  }, [ref, fits]);
  return held;
};

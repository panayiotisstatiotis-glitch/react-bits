import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

// Read once at load. With reduced motion there is no Lenis and no scroll-driven animation: the page is static.
export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduceMotion) document.documentElement.classList.add('motion');

// The first visit in a browser session opens with a blue ring that becomes the logo (Beam.jsx). Return visits, deep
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

// A section title that fades up as a whole as it scrolls in, the way Apple's pages bring in their headlines.
// Call inside useGSAP.
export const riseTitle = (selector, start) =>
  gsap.from(selector, {
    autoAlpha: 0,
    y: 40,
    duration: 1.1,
    ease: 'power3.out',
    scrollTrigger: { trigger: selector, start, once: true }
  });

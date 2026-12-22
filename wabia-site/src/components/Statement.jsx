import { useRef } from 'react';
import { gsap, playOnce, reduceMotion, SplitText, useGSAP } from '../motion.js';
import { Search } from './icons.jsx';

const QUERY = 'plumber near me';
const STATEMENT =
  'Your next customer is already searching. “Plumber near me.” “Handmade candles online.” They choose the first business that looks trustworthy on their phone. We make sure that’s you.';

export default function Statement() {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      if (reduceMotion) return;
      const text = rootRef.current.querySelector('.statement__visual');
      const split = SplitText.create(text, { type: 'words', aria: 'none' });
      const read = { trigger: text, start: 'top 85%', end: 'bottom 55%', scrub: true };

      // Words light up as you read down.
      gsap.fromTo(split.words, { opacity: 0.25 }, { opacity: 1, ease: 'none', stagger: 0.08, scrollTrigger: read });

      // As it arrives, the search box types the query, then "your business" climbs to the top result.
      const card = rootRef.current.querySelector('.search');
      const query = SplitText.create(card.querySelector('.search__query'), { type: 'chars', aria: 'none' });
      const story = gsap
        .timeline({ paused: true })
        .from(query.chars, { autoAlpha: 0, stagger: 0.045, duration: 0.01, ease: 'none' })
        .from('.search__row', { autoAlpha: 0, y: 24, stagger: 0.07, duration: 0.4, ease: 'power3.out' }, '+=0.15')
        .to('.search__row--you', { yPercent: -200, duration: 0.6, ease: 'power3.inOut' }, '+=0.2')
        .to('.search__row--other', { yPercent: 100, duration: 0.6, ease: 'power3.inOut' }, '<')
        .from('.search__badge', { autoAlpha: 0, scale: 0.9, duration: 0.3, ease: 'power3.out' }, '-=0.15');
      playOnce(story, card, 'top 72%');
    },
    { scope: rootRef }
  );

  return (
    <section ref={rootRef} className="statement section" aria-labelledby="statement-title">
      <div className="wrap statement__layout">
        <div data-calm>
          <h2 id="statement-title" className="eyebrow">
            Why it matters
          </h2>
          <p className="statement__text">
            <span className="sr-only">{STATEMENT}</span>
            <span className="statement__visual" aria-hidden="true">
              Your next customer is already searching. <span className="mark">“Plumber near me.”</span>{' '}
              <span className="mark">“Handmade candles online.”</span> They choose the first business that looks
              trustworthy on their phone. We make sure that’s you.
            </span>
          </p>
        </div>
        <div className="search" aria-hidden="true">
          <div className="search__bar">
            <Search />
            <span className="search__query">{QUERY}</span>
            <span className="search__caret" />
          </div>
          <ol className="search__results">
            <li className="search__row search__row--other">
              <i />
              <span>
                <b />
                <em />
              </span>
            </li>
            <li className="search__row search__row--other">
              <i />
              <span>
                <b />
                <em />
              </span>
            </li>
            <li className="search__row search__row--you">
              <i />
              <span>
                <strong>Your business</strong>
                <small>Call now · Shop online · Open today</small>
              </span>
              <span className="search__badge">You</span>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

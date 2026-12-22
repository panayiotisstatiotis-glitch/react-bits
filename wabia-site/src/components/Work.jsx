import { useRef } from 'react';
import { gsap, reduceMotion, riseTitle, useGSAP, useHeld } from '../motion.js';
import { SAMPLE_PAGE } from './Header.jsx';
import { DrosiaDemo, KymaBar, KymaPage, PetrinoBar, PetrinoPage, Phone } from './Concepts.jsx';

const CONCEPTS = [
  {
    name: 'Drosia Air-Con',
    trade: 'Air-con installation & repair',
    town: 'Larnaca',
    build: 'Starter · 1 page',
    note: 'Dark, high-contrast design built around one big call button, with the next free slot on show.',
    features: ['Call button on every screen', 'Next free slot', 'Areas covered'],
    tone: 'dark',
    Demo: DrosiaDemo,
    tryIt: 'Try it: tap Get a quote on the phone, the way a customer would.'
  },
  {
    name: 'Petrino Builders',
    trade: 'Renovations',
    town: 'Limassol',
    build: 'Business · 5 pages',
    note: 'Editorial layout that lets finished projects sell the work, with a clear route to a site visit.',
    features: ['Project drawings', 'Before & after', 'Site visit booking'],
    tone: 'light',
    Page: PetrinoPage,
    Bar: PetrinoBar
  },
  {
    name: 'Kyma Pool Care',
    trade: 'Pool cleaning',
    town: 'Paphos',
    build: 'Pro · Greek & English',
    note: 'Friendly one-pager with simple plans, live water readings and booking over WhatsApp.',
    features: ['Greek & English', 'Plan picker', 'WhatsApp booking'],
    tone: 'light',
    Page: KymaPage,
    Bar: KymaBar
  }
];

// Room for each concept's words under the heading, and for a phone big enough to use.
const fits = section => {
  const [stage, head, device] = ['.work__stage', '.work__head', '.concept__device'].map(s => section.querySelector(s));
  const top = head.offsetTop + head.offsetHeight;
  return (
    device.offsetHeight >= 340 &&
    [...section.querySelectorAll('.concept__info')].every(
      info => info.offsetTop >= top && info.offsetTop + info.offsetHeight <= stage.clientHeight
    )
  );
};

export default function Work() {
  const rootRef = useRef(null);
  const held = useHeld(rootRef, fits);

  useGSAP(
    () => {
      if (!reduceMotion) riseTitle('.work__title', 'top 82%');
    },
    { scope: rootRef }
  );

  // Pinned showcase: the scroll takes each phone through its site; then it zooms past you as the next one rises from
  // behind. Which concept is on is a state (data-at, styles.css), so a swap finishes wherever the scroll stops.
  useGSAP(
    () => {
      if (!held) return;
      const stage = rootRef.current.querySelector('.work__stage');
      const concepts = gsap.utils.toArray('.concept');
      const show = t => {
        stage.classList.toggle('is-on', t > 0.06);
        const on = Math.min(Math.floor(t + 0.12), concepts.length - 1);
        if (concepts[on].dataset.at !== 'on')
          concepts.forEach((c, i) => (c.dataset.at = i < on ? 'past' : i > on ? 'next' : 'on'));
      };
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate() {
          show(this.time());
        },
        scrollTrigger: {
          id: 'work',
          trigger: '.work__track',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          invalidateOnRefresh: true,
          onRefresh: ({ progress, animation }) => show(progress * animation.duration())
        }
      });
      concepts.forEach((concept, i) => {
        const screen = concept.querySelector('.phone__screen');
        const page = concept.querySelector('.phone__page');
        tl.to(page, { y: () => -(page.offsetHeight - screen.clientHeight), duration: 0.78 }, i);
        tl.to(`.work__bar i:nth-child(${i + 1})`, { scaleX: 1, duration: 1 }, i);
      });
      tl.to({}, { duration: 0.15 });
      return () => show(0);
    },
    { scope: rootRef, dependencies: [held], revertOnUpdate: true }
  );

  return (
    <section id="work" ref={rootRef} className="work" tabIndex={-1} aria-labelledby="work-title">
      <div className="work__track">
        <div className="work__stage wrap">
          <header className="work__head" data-calm>
            <p className="eyebrow">Work</p>
            <h2 id="work-title" className="work__title">
              Concept designs
            </h2>
            <p className="work__lede" data-reveal>
              Sample sites for made-up businesses, to show the kind of site we build. Concepts, not client projects.
            </p>
            <div className="work__bar" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </header>
          {CONCEPTS.map(({ name, trade, town, build, note, features, tone, Page, Bar, Demo, tryIt }, i) => (
            <div key={name} className="concept" data-at={i ? 'next' : 'on'}>
              <div className="concept__info" data-calm>
                <p className="concept__count">Concept 0{i + 1} / 03</p>
                <h3 className="concept__name">{name}</h3>
                <dl className="concept__spec">
                  <div>
                    <dt>Business</dt>
                    <dd>{trade}</dd>
                  </div>
                  <div>
                    <dt>Town</dt>
                    <dd>{town}</dd>
                  </div>
                  <div>
                    <dt>Build</dt>
                    <dd>{build}</dd>
                  </div>
                </dl>
                <p className="concept__note">{note}</p>
                {tryIt && (
                  <p className="concept__try">
                    {tryIt} <a href={SAMPLE_PAGE}>Open the full sample site</a>
                  </p>
                )}
                <p className="concept__fiction">Concept · fictional business</p>
              </div>
              <div className="concept__device">
                {Demo ? (
                  <Demo />
                ) : (
                  <Phone tone={tone} bar={<Bar />}>
                    <Page />
                  </Phone>
                )}
                {features.map((f, k) => (
                  <span key={f} className={`callout callout--${k}`} style={{ '--i': k }} aria-hidden="true">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

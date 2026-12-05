import { useRef } from 'react';
import SpotlightCard from '../bits/SpotlightCard.jsx';
import { QUOTE_PAGE } from './Header.jsx';
import { gsap, reduceMotion, riseTitle, useGSAP } from '../motion.js';
import { Arrow, Check } from './icons.jsx';
import Odometer from './Odometer.jsx';
import PlanScene from './PlanScene.jsx';

const PLANS = [
  {
    name: 'Starter',
    price: 249,
    pitch: 'A one-page site that gets you found and called.',
    includes: 'What you get',
    features: [
      'One-page website',
      'Designed for phones first',
      'Tap-to-call and WhatsApp buttons',
      'Enquiry form to your inbox',
      'Google Maps and opening hours',
      'Lifetime support after launch'
    ],
    time: 'Live in about a week'
  },
  {
    name: 'Business',
    price: 459,
    featured: true,
    pitch: 'Room for your services, your best work and the areas you cover.',
    includes: 'Everything in Starter, plus',
    features: [
      'Up to 5 pages',
      'A page for each main service',
      'Photo gallery of your work',
      'Local search basics',
      'Google Business Profile set-up'
    ],
    time: 'Live in about two weeks'
  },
  {
    name: 'Pro',
    price: 889,
    pitch: 'A bilingual site built to win more local searches.',
    includes: 'Everything in Business, plus',
    features: [
      'Up to 10 pages',
      'Two language versions',
      'A page for each town you cover',
      'Quote form with photo upload',
      'Speed and search tuning'
    ],
    time: 'Live in about three weeks'
  }
];

// What every price includes, said next to the prices.
const FACTS = [
  ['VAT', 'Included in every website price'],
  ['Support', 'For life, after launch'],
  ['Hosting', 'Not included']
];

export default function Pricing() {
  const rootRef = useRef(null);
  useGSAP(
    (context, contextSafe) => {
      if (reduceMotion) return;
      riseTitle('.pricing__title', 'top 82%', 0.016, contextSafe);

      // VAT, support and hosting rise in one after another.
      gsap.from('.pricing__facts > div', {
        y: 40,
        opacity: 0,
        stagger: 0.2,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.pricing__facts', start: 'top 92%', end: 'top 62%', scrub: 0.5 }
      });
    },
    { scope: rootRef }
  );

  return (
    <section id="pricing" ref={rootRef} className="pricing section" tabIndex={-1} aria-labelledby="pricing-title">
      <div className="wrap">
        <div className="section-head">
          <p className="eyebrow">Pricing</p>
          <h2 id="pricing-title" className="pricing__title">
            Fixed prices. No surprises.
          </h2>
          <p className="section-lede" data-reveal>
            Website packages. Pick a starting point and we’ll confirm the exact price in writing before any work begins.
            Selling online? <a href="#shops">See online shops</a>.
          </p>
        </div>
        <dl className="pricing__facts">
          {FACTS.map(([term, detail]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <PlanScene
          names={PLANS.map(p => p.name)}
          label="Plan"
          bands={[
            'Fixed price · No surprises · Fixed price · No surprises · ',
            'VAT included · Support for life · VAT included · Support for life · '
          ]}
        >
          {PLANS.map(({ name, price, featured, pitch, includes, features, time }) => (
            <div key={name} className="ticket-slot">
              <SpotlightCard
                theme="light"
                className={featured ? 'ticket ticket--lime' : 'ticket'}
                spotlightColor={featured ? '#0a0b0f' : '#b8f23d'}
                intensity={0.22}
                spotlightSize={320}
                style={featured ? { '--spotlight-card-surface': '#b8f23d' } : undefined}
                aria-labelledby={`plan-${name}`}
              >
                {featured && (
                  <span className="ticket__tape" aria-hidden="true">
                    Most picked · Most picked · Most picked
                  </span>
                )}
                <div className="ticket__head mono">
                  <span>Website</span>
                  <span>Nº {String(price).padStart(4, '0')}</span>
                </div>
                <h3 id={`plan-${name}`} className="ticket__name">
                  {name}
                </h3>
                <p className="ticket__price">
                  <span className="sr-only">€{price}</span>
                  <span aria-hidden="true">
                    <span className="ticket__cur">€</span>
                    <Odometer value={price} />
                  </span>
                </p>
                <p className="ticket__terms mono">
                  {featured ? 'VAT included · our pick for most businesses' : 'Fixed price · VAT included'}
                </p>
                <p className="ticket__pitch">{pitch}</p>
                <hr className="ticket__perf" />
                <p className="ticket__includes">{includes}:</p>
                <ul className="ticket__features">
                  {features.map(f => (
                    <li key={f}>
                      <Check />
                      {f}
                    </li>
                  ))}
                </ul>
                <p className="ticket__time mono">{time}</p>
                <a
                  className="btn btn--ink btn--block"
                  href={`${QUOTE_PAGE}?plan=${name.toLowerCase()}`}
                  data-cursor-label="Pick"
                >
                  Request a quote <Arrow className="btn__arrow" />
                </a>
                <span className="ticket__barcode" aria-hidden="true" />
                <span className="ticket__stamp" aria-hidden="true">
                  Fixed price
                </span>
                <span className="ticket__sweep" aria-hidden="true" />
              </SpotlightCard>
            </div>
          ))}
        </PlanScene>
        <p className="pricing__note" data-reveal>
          Prices cover designing and building your site, VAT included. Hosting and your domain name are separate running
          costs: your written quote lists them before you pay anything.
        </p>
      </div>
    </section>
  );
}

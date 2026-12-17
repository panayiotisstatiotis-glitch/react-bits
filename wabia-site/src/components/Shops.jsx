import { useRef } from 'react';
import SpotlightCard from '../bits/SpotlightCard.jsx';
import { QUOTE_PAGE } from './Header.jsx';
import { reduceMotion, riseTitle, useGSAP } from '../motion.js';
import { Alert, Arrow, Check } from './icons.jsx';
import Odometer from './Odometer.jsx';
import PlanScene from './PlanScene.jsx';

// Online shops that take card payments through Stripe. Each price is the total (website + shop), with the split shown
// underneath, so nobody gets a surprise. "from" because bigger shops get a custom quote. Ids match the quote form's
// plan choices.
const SHOPS = [
  {
    id: 'shop-starter',
    name: 'Starter',
    total: '1,199',
    website: '249',
    shop: '950',
    care: '290',
    includes: 'What you get',
    features: ['Up to about 25 products', 'Card payments', 'Simple shipping', 'Mobile-friendly']
  },
  {
    id: 'shop-business',
    name: 'Business',
    total: '1,949',
    website: '249',
    shop: '1,700',
    care: '490',
    popular: true,
    includes: 'Everything in Starter, plus',
    features: [
      'Up to about 100 products',
      'Categories',
      'Product options (size, colour)',
      'Discount codes',
      'Shipping zones'
    ]
  },
  {
    id: 'shop-pro',
    name: 'Pro',
    total: '2,959',
    website: '459',
    shop: '2,500',
    care: '790',
    requires: 'Requires at least the €459 Business website, already included in this price.',
    includes: 'Everything in Business, plus',
    features: [
      '100 or more products, or bulk import',
      'Courier and invoicing integration',
      'Multiple languages and currencies'
    ],
    custom: 'Bigger shops get a custom quote.'
  }
];

// Shop tickets carry more (the split, yearly care, Pro's requirement), so the stage only holds on screens where all
// three fit under the header; smaller desktops get the deal-in instead.
const SCENE_MEDIA = {
  hold: '(min-width: 1200px) and (min-height: 800px)',
  wide: '(min-width: 1000px) and (max-width: 1199px), (min-width: 1200px) and (max-height: 799px)'
};

const STEPS = [
  ['We build your shop', 'Fully online, wherever you are, over calls, email and messages.'],
  ['You approve it', 'You check everything and tell us what to change before it goes live.'],
  [
    'Payments go to you',
    'Your shop takes card payments through your own Stripe account, so the money from each sale goes to you.'
  ],
  ['We stay on for support', 'We’re still here for updates and changes, covered by your yearly care.']
];

export default function Shops() {
  const rootRef = useRef(null);

  useGSAP(
    (context, contextSafe) => {
      if (reduceMotion) return;
      riseTitle('.shops__title', 'top 82%', 0.016, contextSafe);
    },
    { scope: rootRef }
  );

  return (
    <section id="shops" ref={rootRef} className="shops section" tabIndex={-1} aria-labelledby="shops-title">
      <div className="wrap">
        <div className="section-head">
          <p className="eyebrow">Online shops</p>
          <h2 id="shops-title" className="shops__title">
            Online shops with Stripe payments.
          </h2>
          <p className="section-lede" data-reveal>
            Your website and an online shop, built together, taking card payments through Stripe. Every price below is
            the total, website included, so nothing comes as a surprise.
          </p>
        </div>

        <PlanScene
          names={SHOPS.map(s => s.name)}
          label="Shop"
          media={SCENE_MEDIA}
          bands={[
            'Online shops · Payments by Stripe · Online shops · Payments by Stripe · ',
            'Total price · Website included · Total price · Website included · '
          ]}
        >
          {SHOPS.map(({ id, name, total, website, shop, care, popular, requires, includes, features, custom }) => (
            <div key={id} className="ticket-slot">
              <SpotlightCard
                theme="light"
                className={popular ? 'ticket shop-ticket shop--popular' : 'ticket shop-ticket'}
                spotlightColor="#0071e3"
                intensity={0.22}
                spotlightSize={320}
                aria-labelledby={`${id}-name`}
              >
                <div className="ticket__head mono">
                  <span>Online shop</span>
                  {popular ? (
                    <span className="shop__flag">Most popular</span>
                  ) : (
                    <span>Nº {total.replace(',', '')}</span>
                  )}
                </div>
                <h3 id={`${id}-name`} className="ticket__name">
                  {name}
                </h3>
                <p className="ticket__price">
                  <span className="sr-only">from €{total}</span>
                  <span aria-hidden="true">
                    <span className="shop__from">from</span>
                    <span className="ticket__cur">€</span>
                    <Odometer value={total} />
                  </span>
                </p>
                <p className="shop__split mono">
                  Website €{website} + shop €{shop}
                </p>
                {requires && (
                  <p className="shop__requires">
                    <Alert /> {requires}
                  </p>
                )}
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
                {custom && <p className="shop__custom">{custom}</p>}
                <p className="shop__care">
                  <span className="mono">Yearly care</span> <strong>€{care}/year</strong>
                </p>
                <a className="btn btn--ink btn--block" href={`${QUOTE_PAGE}?plan=${id}`} data-cursor-label="Start">
                  Get started<span className="sr-only"> with the {name} shop</span> <Arrow className="btn__arrow" />
                </a>
                <span className="ticket__barcode" aria-hidden="true" />
                <span className="ticket__stamp" aria-hidden="true">
                  Total price
                </span>
                <span className="ticket__sweep" aria-hidden="true" />
              </SpotlightCard>
            </div>
          ))}
        </PlanScene>

        <div className="shops__notes" data-reveal>
          <p>
            <strong>Yearly care includes</strong> updates, fixes, small product and content changes, and support.
          </p>
          <p className="shops__fees">
            Card fees are taken automatically by Stripe on each sale, depending on your country. Hosting is not
            included, as with our websites.
          </p>
        </div>

        <div className="shop-steps">
          <h3 className="shop-steps__title">How your online shop works</h3>
          <ol className="shop-steps__list">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="shop-step" data-reveal>
                <span className="shop-step__n mono" aria-hidden="true">
                  0{i + 1}
                </span>
                <h4 className="shop-step__title">{title}</h4>
                <p className="shop-step__text">{text}</p>
              </li>
            ))}
          </ol>
          <a className="btn btn--accent btn--lg" href={QUOTE_PAGE} data-cursor-label="Start">
            Get started<span className="sr-only"> with your online shop</span> <Arrow className="btn__arrow" />
          </a>
        </div>
      </div>
    </section>
  );
}

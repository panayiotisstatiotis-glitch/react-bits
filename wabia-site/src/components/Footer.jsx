import Magnet from '../bits/Magnet.jsx';
import TextPressure from '../bits/TextPressure.jsx';
import { finePointer, reduceMotion } from '../motion.js';
import { QUOTE_PAGE } from './Header.jsx';
import { Arrow } from './icons.jsx';

export default function Footer({ home }) {
  const to = id => (home ? `#${id}` : `./#${id}`);
  return (
    <footer className="footer">
      {home && (
        <div className="wrap footer__cta" data-reveal>
          <p className="footer__big">Ready when you are.</p>
          <Magnet disabled={!finePointer || reduceMotion} padding={60} magnetStrength={3}>
            <a className="btn btn--accent btn--lg" href={QUOTE_PAGE} data-cursor-label="Quote">
              Request a quote <Arrow className="btn__arrow" />
            </a>
          </Magnet>
        </div>
      )}
      {/* The wordmark bulges wider and heavier near the cursor (or a finger), and ripples on its own when idle. */}
      <div className="footer__mark">
        <TextPressure
          text="WABIA"
          fontFamily="'Anybody Variable', sans-serif"
          fontUrl=""
          italic={false}
          idle="wave"
          idleSpeed={0.6}
          radius={0.45}
          minFontSize={56}
        />
      </div>
      <div className="wrap footer__grid">
        <p className="footer__about">
          <strong>Wabia</strong> builds fixed-price websites and online shops for businesses everywhere. Based in
          Cyprus, working with clients worldwide.
        </p>
        <nav aria-label="Footer">
          <ul className="footer__links">
            <li>
              <a href={to('work')}>Work</a>
            </li>
            <li>
              <a href={to('process')}>Process</a>
            </li>
            <li>
              <a href={to('pricing')}>Pricing</a>
            </li>
            <li>
              <a href={to('shops')}>Online shops</a>
            </li>
            <li>
              <a href={QUOTE_PAGE}>Request a quote</a>
            </li>
            <li>
              <a href={home ? '#top' : '#quote'}>Back to top</a>
            </li>
          </ul>
        </nav>
        <p className="footer__legal mono">© {new Date().getFullYear()} Wabia · Concept designs shown are fictional</p>
      </div>
    </footer>
  );
}

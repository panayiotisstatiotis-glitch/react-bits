import { QUOTE_PAGE } from './Header.jsx';

export default function Footer({ home }) {
  const to = id => (home ? `#${id}` : `./#${id}`);
  return (
    <footer className="footer">
      {home && (
        <div className="wrap footer__cta" data-reveal>
          <p className="footer__big" data-calm>
            Ready when you are.
          </p>
          <a className="btn btn--accent btn--lg" href={QUOTE_PAGE}>
            Request a quote
          </a>
        </div>
      )}
      <div className="wrap footer__grid" data-calm>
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

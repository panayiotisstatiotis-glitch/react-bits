import { DrosiaPage } from './components/Concepts.jsx';
import { useDrosiaDemo } from './components/drosia-demo.jsx';

// Arriving from the small phone on the home page (sample.html?open=what) starts that journey straight away.
const start = new URLSearchParams(location.search).get('open');

// A sample website a business owner can open on their own phone: the air-con concept at full size, with the same
// Call now / Get a quote journeys their customers would take. Fictional, and it says so before anything else.
export default function SampleSite() {
  const { bar, screen } = useDrosiaDemo({ start });
  return (
    <>
      <header className="sample__banner">
        <p>
          <strong>Sample website by Wabia.</strong> Drosia Air-Con is a made-up business, so nothing you send here goes
          anywhere.
        </p>
        <nav className="sample__switch" aria-label="Sample websites">
          <a href="sample.html" aria-current="page">
            Local business
          </a>
          <a href="sample-landing.html">Landing page</a>
        </nav>
        <a className="sample__back" href="./">
          Back to Wabia
        </a>
      </header>
      <main className="phone phone--dark sample">
        <div className="phone__screen sample__screen">
          <div className="phone__page">
            <DrosiaPage />
          </div>
          <div className="phone__bar">{bar}</div>
          {screen}
        </div>
      </main>
    </>
  );
}

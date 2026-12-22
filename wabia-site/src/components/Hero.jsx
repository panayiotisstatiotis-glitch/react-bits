import { useEffect, useRef } from 'react';
import { QUOTE_PAGE, SAMPLE_PAGE } from './Header.jsx';
import { focusIn, gsap, intro, reduceMotion, settleTitle, useGSAP } from '../motion.js';
import { Arrow, LogoMark, Phone, Chat, Doc } from './icons.jsx';

const PINGS = [
  { Icon: Phone, title: 'Incoming call', text: 'New customer · •• •• 12' },
  { Icon: Chat, title: 'WhatsApp', text: '“Are you open today?”' },
  { Icon: Doc, title: 'New order', text: 'Online shop · 2 items' }
];

export default function Hero() {
  const rootRef = useRef(null);
  const stageRef = useRef(null);

  // Layout (runs with reduced motion too): size the phone to the stage.
  useEffect(() => {
    const stage = stageRef.current;
    const layout = () => {
      const W = stage.clientWidth;
      const H = stage.clientHeight || innerHeight;
      const pw = Math.round(Math.min(300, W * 0.7, (H * 0.82 * 9) / 19.5));
      const ph = Math.round((pw * 19.5) / 9);
      const track = stage.parentElement;
      track.style.setProperty('--pw', `${pw}px`);
      track.style.setProperty('--ph', `${ph}px`);
      track.style.setProperty('--shrink', pw / W);
      // Where the screen's edges end up when it has shrunk into the phone (read by the clip-path in CSS).
      track.style.setProperty('--cx', `${(W - pw) / 2}px`);
      track.style.setProperty('--cy', `${(H - ph) / 2}px`);
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  useGSAP(
    () => {
      if (reduceMotion) return;
      // Entrance, once the opening ring has become the logo: the headline comes into focus letter by letter, then the
      // offer and the buttons.
      const enter = gsap
        .timeline({ paused: true })
        .add(settleTitle('.hero__title'))
        .add(focusIn('.hero__sub, .hero__ctas', { stagger: 0.08 }), 0.3);
      intro.done.then(() => enter.play());

      // Scroll: the page shrinks into a phone's screen on a light panel (--z), and then the phone rings. What comes and
      // goes around it is a state (styles.css), so it finishes by itself wherever the scroll stops.
      const track = rootRef.current.querySelector('.hero__track');
      const show = t => {
        track.classList.toggle('is-leaving', t > 0.08);
        track.classList.toggle('is-phone', t > 0.46);
        track.classList.toggle('is-ringing', t > 0.7);
      };
      gsap
        .timeline({
          onUpdate() {
            show(this.time());
          },
          scrollTrigger: {
            id: 'hero',
            trigger: track,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.5,
            onRefresh: ({ progress, animation }) => show(progress * animation.duration())
          }
        })
        .to('.hero__screen, .hero__dark', { '--z': 1, duration: 0.42, ease: 'power2.inOut' }, 0.08)
        .to({}, { duration: 0.55 }, 0.5);
    },
    { scope: rootRef }
  );

  return (
    <section id="top" ref={rootRef} className="hero" tabIndex={-1} aria-labelledby="hero-title">
      <div className="hero__track">
        {/* What lies under the river here: the light page around the phone, and the dark one that shrinks into it. */}
        <div className="hero__ground" aria-hidden="true">
          <div className="hero__held">
            <div className="hero__light" />
            <div className="hero__dark" />
          </div>
        </div>
        <div ref={stageRef} className="hero__stage">
          <div className="hero__paper" aria-hidden="true" data-calm>
            <div className="hero__caption">
              <p className="hero__caption-text">Built for the phone in your customer’s hand.</p>
            </div>
            <p className="hero__note hero__note--a">Call button inside thumb reach</p>
            <p className="hero__note hero__note--b">WhatsApp in one tap</p>
            <p className="hero__note hero__note--c">Quote form, four fields</p>
          </div>

          <div className="hero__phone" aria-hidden="true">
            <div className="hero__phone-screen">
              <div className="mini">
                <div className="mini__nav">
                  <LogoMark className="mini__logo" /> wabia <span className="mini__menu" />
                </div>
                <p className="mini__h">
                  Websites and online shops for businesses <span>everywhere.</span>
                </p>
                <p className="mini__p">Fixed-price websites and online shops, worldwide.</p>
                <span className="mini__btn">
                  Request a quote <Arrow />
                </span>
                {/* Three empty rows, until the phone rings. */}
                <div className="mini__rows">
                  {PINGS.map(({ Icon, title, text }, i) => (
                    <div key={title} className="mini__row">
                      <p className="hero__ping" style={{ '--i': i }}>
                        <span className="hero__ping-icon">
                          <Icon />
                        </span>
                        <span>
                          <strong>{title}</strong>
                          {text}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <span className="phone__thumb" />
            </div>
          </div>

          <div className="hero__screen">
            <div className="hero__inner wrap" data-calm>
              <div className="hero__text">
                <h1 id="hero-title" className="hero__title">
                  Websites and online shops for businesses <span className="hl">everywhere.</span>
                </h1>
                <p className="hero__sub">
                  Fixed-price websites and online shops for every kind of business, from plumbers and cleaners to shops,
                  cafés and brands. We’re based in Cyprus and work with clients worldwide, fully online: calls, email
                  and messages.
                </p>
              </div>
              <div className="hero__lower">
                <div className="hero__ctas">
                  <a className="btn btn--accent btn--lg" href={QUOTE_PAGE}>
                    Request a quote
                  </a>
                  <a className="btn btn--ghost btn--lg" href={SAMPLE_PAGE}>
                    Try a sample website
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

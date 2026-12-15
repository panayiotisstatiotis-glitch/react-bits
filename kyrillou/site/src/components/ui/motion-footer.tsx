"use client";

import * as React from "react";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

// Register ScrollTrigger safely for React
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// Every movement below is skipped when the visitor asks for reduced motion.
const MOTION = "(prefers-reduced-motion: no-preference)";

// -------------------------------------------------------------------------
// 1. THEME-ADAPTIVE INLINE STYLES
// -------------------------------------------------------------------------
// The site's own self-hosted sans (Tailwind's --font-sans) replaces the Google Fonts import: no request to a third party.
const STYLES = `
.cinematic-footer-wrapper {
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;

  /* Dynamic Variables using standard shadcn/tailwind v4 tokens */
  --pill-bg-1: color-mix(in oklch, var(--foreground) 3%, transparent);
  --pill-bg-2: color-mix(in oklch, var(--foreground) 1%, transparent);
  --pill-shadow: color-mix(in oklch, var(--background) 50%, transparent);
  --pill-highlight: color-mix(in oklch, var(--foreground) 10%, transparent);
  --pill-inset-shadow: color-mix(in oklch, var(--background) 80%, transparent);
  --pill-border: color-mix(in oklch, var(--foreground) 8%, transparent);

  --pill-bg-1-hover: color-mix(in oklch, var(--foreground) 8%, transparent);
  --pill-bg-2-hover: color-mix(in oklch, var(--foreground) 2%, transparent);
  --pill-border-hover: color-mix(in oklch, var(--foreground) 20%, transparent);
  --pill-shadow-hover: color-mix(in oklch, var(--background) 70%, transparent);
  --pill-highlight-hover: color-mix(in oklch, var(--foreground) 20%, transparent);
}
/* No Tailwind preflight on this site: give the footer the border-box sizing and plain links its utilities expect. */
.cinematic-footer-wrapper, .cinematic-footer-wrapper * { box-sizing: border-box; }
.cinematic-footer-wrapper :where(a) { text-decoration: none; }

/* Opacity only: scaling an 80px-blurred shape forever costs a repaint every frame. */
@keyframes footer-breathe {
  0% { opacity: 0.6; }
  100% { opacity: 1; }
}

@keyframes footer-scroll-marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.animate-footer-breathe {
  animation: footer-breathe 8s ease-in-out infinite alternate;
}

.animate-footer-scroll-marquee {
  animation: footer-scroll-marquee 40s linear infinite;
}
@media (hover: hover) and (pointer: fine) { .footer-marquee:hover .animate-footer-scroll-marquee { animation-play-state: paused; } }

@media (prefers-reduced-motion: reduce) {
  .animate-footer-breathe, .animate-footer-scroll-marquee { animation: none; }
}

/* Theme-adaptive Grid Background */
.footer-bg-grid {
  background-size: 60px 60px;
  background-image:
    linear-gradient(to right, color-mix(in oklch, var(--foreground) 3%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in oklch, var(--foreground) 3%, transparent) 1px, transparent 1px);
  mask-image: linear-gradient(to bottom, transparent, black 30%, black 70%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent, black 30%, black 70%, transparent);
}

/* Theme-adaptive Aurora Glow */
.footer-aurora {
  background: radial-gradient(
    circle at 50% 50%,
    color-mix(in oklch, var(--primary) 15%, transparent) 0%,
    color-mix(in oklch, var(--secondary) 15%, transparent) 40%,
    transparent 70%
  );
}

/* Glass Pill Theming (transform is left out of the transition: GSAP moves the pills) */
.footer-glass-pill {
  user-select: none;
  -webkit-user-select: none;
  background: linear-gradient(145deg, var(--pill-bg-1) 0%, var(--pill-bg-2) 100%);
  box-shadow:
      0 10px 30px -10px var(--pill-shadow),
      inset 0 1px 1px var(--pill-highlight),
      inset 0 -1px 2px var(--pill-inset-shadow);
  border: 1px solid var(--pill-border);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease;
}

@media (hover: hover) and (pointer: fine) { /* touch fakes a hover on tap and leaves it stuck */
/* The blur behind is recomputed every frame while a pill follows the mouse, so a hovered (moving) pill drops it. */
.footer-glass-pill:hover {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  background: linear-gradient(145deg, var(--pill-bg-1-hover) 0%, var(--pill-bg-2-hover) 100%);
  border-color: var(--pill-border-hover);
  box-shadow:
      0 20px 40px -10px var(--pill-shadow-hover),
      inset 0 1px 1px var(--pill-highlight-hover);
  color: var(--foreground);
}
}

/* Giant Background Text Masking */
.footer-giant-bg-text {
  font-size: 26vw;
  line-height: 0.75;
  font-weight: 900;
  letter-spacing: -0.05em;
  color: transparent;
  -webkit-text-stroke: 1px color-mix(in oklch, var(--foreground) 5%, transparent);
  background: linear-gradient(180deg, color-mix(in oklch, var(--foreground) 10%, transparent) 0%, transparent 60%);
  -webkit-background-clip: text;
  background-clip: text;
}

/* Metallic Text Glow */
.footer-text-glow {
  background: linear-gradient(180deg, var(--foreground) 0%, color-mix(in oklch, var(--foreground) 40%, transparent) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0px 0px 20px color-mix(in oklch, var(--foreground) 15%, transparent));
}
`;

// -------------------------------------------------------------------------
// 2. MAGNETIC BUTTON PRIMITIVE (Zero Dependency)
// -------------------------------------------------------------------------
export type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    as?: React.ElementType;
  };

const MagneticButton = React.forwardRef<HTMLElement, MagneticButtonProps>(
  ({ className, children, as: Component = "button", ...props }, forwardedRef) => {
    const localRef = useRef<HTMLElement>(null);

    useEffect(() => {
      const element = localRef.current;
      if (!element) return;

      // A real mouse only: a tap would fire one stray mousemove and throw the pill sideways.
      const mm = gsap.matchMedia();
      mm.add(`${MOTION} and (hover: hover) and (pointer: fine)`, () => {
        const handleMouseMove = (e: MouseEvent) => {
          const rect = element.getBoundingClientRect();
          const h = rect.width / 2;
          const w = rect.height / 2;
          const x = e.clientX - rect.left - h;
          const y = e.clientY - rect.top - w;

          gsap.to(element, {
            x: x * 0.4,
            y: y * 0.4,
            scale: 1.05,
            ease: "power2.out",
            duration: 0.4,
          });
        };

        const handleMouseLeave = () => {
          gsap.to(element, {
            x: 0,
            y: 0,
            scale: 1,
            ease: "power3.out", // no force was applied, so no bounce
            duration: 0.5,
          });
        };

        element.addEventListener("mousemove", handleMouseMove);
        element.addEventListener("mouseleave", handleMouseLeave);

        return () => {
          element.removeEventListener("mousemove", handleMouseMove);
          element.removeEventListener("mouseleave", handleMouseLeave);
        };
      });

      return () => mm.revert();
    }, []);

    return (
      <Component
        ref={(node: HTMLElement) => {
          (localRef as React.MutableRefObject<HTMLElement | null>).current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        className={cn("cursor-pointer", className)}
        {...props}
      >
        {children}
      </Component>
    );
  }
);
MagneticButton.displayName = "MagneticButton";

// -------------------------------------------------------------------------
// 3. MAIN COMPONENT
// -------------------------------------------------------------------------
export type FooterLink = { label: string; href: string; icon?: React.ReactNode; lang?: string };

export type CinematicFooterProps = {
  heading: string;
  /** The word set huge behind everything; its size shrinks with its length so it never runs off the screen. */
  giantText: string;
  marquee: string[];
  primaryLinks: FooterLink[];
  secondaryLinks: FooterLink[];
  /** Shown in the glass pill at the bottom. */
  badge?: React.ReactNode;
  copyright: string;
  /** Small links under the copyright line, such as the shop's terms and privacy pages. */
  legal?: { label: string; links: FooterLink[] };
  backToTopLabel: string;
};

const MarqueeItem = ({ items }: { items: string[] }) => (
  <div className="flex items-center space-x-12 px-6">
    {items.map((item, i) => (
      <React.Fragment key={i}>
        <span>{item}</span> <span className={i % 2 ? "text-secondary/60" : "text-primary/60"}>✦</span>
      </React.Fragment>
    ))}
  </div>
);

export function CinematicFooter({
  heading,
  giantText,
  marquee,
  primaryLinks,
  secondaryLinks,
  badge,
  copyright,
  legal,
  backToTopLabel,
}: CinematicFooterProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const giantTextRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // React strict mode compatible: matchMedia's revert undoes every tween and trigger made inside it.
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      // Background Parallax
      gsap.fromTo(
        giantTextRef.current,
        { y: "10vh", scale: 0.8, opacity: 0 },
        {
          y: "0vh",
          scale: 1,
          opacity: 1,
          ease: "power1.out",
          scrollTrigger: {
            trigger: wrapperRef.current,
            start: "top 80%",
            end: "bottom bottom",
            scrub: 1,
          },
        }
      );

      // Staggered Content Reveal
      gsap.fromTo(
        [headingRef.current, linksRef.current],
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.15,
          ease: "power3.out",
          scrollTrigger: {
            trigger: wrapperRef.current,
            start: "top 40%",
            end: "top 25%", // done while the footer is still arriving: its actions never wait
            scrub: true, // tied to the scroll, no catch-up lag
          },
        }
      );
    });

    return () => mm.revert();
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      {/*
        The "Curtain Reveal" Wrapper:
        It sits in standard flow. Because it has clip-path, its contents
        are ONLY visible within its bounding box. (svh: phone browser bars never hide the bottom row.)
        Under 700px tall (small phones, phones held sideways, short laptop windows) a fixed footer can't show all
        of itself, so there it scrolls with the page instead and its last line and legal links stay reachable.
      */}
      <div
        ref={wrapperRef}
        className="relative h-svh w-full [@media(max-height:700px)]:h-auto"
        style={{ clipPath: "polygon(0% 0, 100% 0%, 100% 100%, 0 100%)" }}
        // Focus never scrolls a fixed element into view, so a keyboard user could land on links still hidden
        // behind the page: bring the whole curtain up (it reveals on scroll) when the keyboard reaches it.
        onFocus={(e) => { const w = wrapperRef.current; if (w && e.target.matches(":focus-visible") && w.offsetHeight <= innerHeight + 1) w.scrollIntoView({ block: "end" }); }}
      >
        {/* The actual footer stays fixed to the viewport underneath everything */}
        <footer className="fixed bottom-0 left-0 flex h-svh [@media(max-height:700px)]:relative [@media(max-height:700px)]:h-auto [@media(max-height:700px)]:min-h-svh w-full pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex-col justify-between overflow-hidden bg-background text-foreground cinematic-footer-wrapper">

          {/* Ambient Light & Grid Background */}
          <div className="footer-aurora absolute left-1/2 top-1/2 h-[60vh] w-[80vw] -translate-x-1/2 -translate-y-1/2 animate-footer-breathe rounded-[50%] blur-[80px] pointer-events-none z-0" />
          <div className="footer-bg-grid absolute inset-0 z-0 pointer-events-none" />

          {/* Giant background text */}
          <div
            ref={giantTextRef}
            aria-hidden="true"
            className="footer-giant-bg-text absolute -bottom-[0.1em] left-1/2 -translate-x-1/2 whitespace-nowrap z-0 pointer-events-none select-none"
            style={{ fontSize: `${Math.min(26, 150 / giantText.length)}vw` }}
          >
            {giantText}
          </div>

          {/* 1. Diagonal Sleek Marquee (Top of footer, below the site's sticky header) */}
          <div aria-hidden="true" className="footer-marquee absolute top-[calc(var(--header-h)+1.5rem)] left-0 w-full overflow-hidden border-y border-border/50 bg-background/85 py-4 z-10 -rotate-2 scale-110 shadow-2xl">
            <div className="flex w-max animate-footer-scroll-marquee text-xs md:text-sm font-bold tracking-[0.3em] text-muted-foreground uppercase">
              <MarqueeItem items={marquee} />
              <MarqueeItem items={marquee} />
            </div>
          </div>

          {/* 2. Main Center Content */}
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 md:px-6 mt-[calc(var(--header-h)+5.5rem)] w-full max-w-5xl mx-auto">
            <h2
              ref={headingRef}
              className="text-5xl md:text-8xl font-black footer-text-glow tracking-tighter mb-6 md:mb-12 text-center"
            >
              {heading}
            </h2>

            {/* Interactive Magnetic Pills Layout */}
            <div ref={linksRef} className="flex flex-col items-center gap-4 md:gap-6 w-full">
              {/* Primary actions */}
              <div className="flex flex-wrap justify-center gap-3 md:gap-4 w-full">
                {primaryLinks.map((link) => (
                  <MagneticButton key={link.href} as="a" href={link.href} lang={link.lang} className="footer-glass-pill px-7 py-3.5 md:px-10 md:py-5 rounded-full text-foreground font-bold text-sm md:text-base flex items-center gap-3 group">
                    {link.icon}
                    {link.label}
                  </MagneticButton>
                ))}
              </div>

              {/* Secondary Text Links */}
              <div className="flex flex-wrap justify-center gap-3 md:gap-6 w-full md:mt-2">
                {secondaryLinks.map((link) => (
                  <MagneticButton key={link.href} as="a" href={link.href} lang={link.lang} className="footer-glass-pill px-4 md:px-6 py-3 rounded-full text-muted-foreground font-medium text-xs md:text-sm hover:text-foreground">
                    {link.label}
                  </MagneticButton>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Bottom Bar (phones: badge and back-to-top share a row, copyright below) */}
          <div className="relative z-20 w-full pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] md:pb-[max(2rem,calc(env(safe-area-inset-bottom)+0.75rem))] px-6 md:px-12 flex flex-wrap md:flex-nowrap items-center justify-center md:justify-between gap-x-4 gap-y-3 md:gap-6">

            {/* Copyright, with the legal links under it */}
            <div className="order-3 basis-full md:basis-auto md:order-1 flex flex-col items-center md:items-start gap-1">
              <p className="text-muted-foreground text-[10px] md:text-xs font-semibold tracking-widest uppercase text-center md:text-left text-balance">
                {copyright}
              </p>
              {legal && (
                <nav aria-label={legal.label} className="flex flex-wrap justify-center md:justify-start gap-x-4">
                  {legal.links.map((link) => (
                    <a key={link.href} href={link.href} className="inline-flex min-h-6 items-center text-xs text-muted-foreground underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground hover:underline">
                      {link.label}
                    </a>
                  ))}
                </nav>
              )}
            </div>

            {badge && (
              <div className="footer-glass-pill px-6 py-3 rounded-full flex items-center gap-2 order-1 md:order-2 cursor-default border-border/50 text-[10px] md:text-xs font-bold uppercase tracking-widest [&_p]:m-0">
                {badge}
              </div>
            )}

            {/* Back to top: a link to the opening, so focus moves there too and reduced motion jumps instead of gliding */}
            <MagneticButton
              as="a"
              href="#top"
              aria-label={backToTopLabel}
              className="w-12 h-12 rounded-full footer-glass-pill flex items-center justify-center text-muted-foreground hover:text-foreground group order-2 md:order-3"
            >
              <ArrowUp aria-hidden="true" className="w-5 h-5 transform group-hover:-translate-y-1.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" />
            </MagneticButton>

          </div>
        </footer>
      </div>
    </>
  );
}

'use client'
import { useEffect, useRef } from 'react'

export type NavLink = { href: string; label: string; current?: 'page' | 'true' }

/** Every width: the shop and the four sections behind one button, in a native popover that grows out from under it. */
export default function Menu({ label, navLabel, links }: { label: string; navLabel: string; links: NavLink[] }) {
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const p = panel.current
    if (!p) return
    // The popover sits in the top layer, so it is placed against the button each time it opens.
    const place = (e: Event) => {
      const b = btn.current
      if ((e as ToggleEvent).newState !== 'open' || !b) return
      const r = b.getBoundingClientRect()
      p.style.top = `${r.bottom + 8}px`
      p.style.right = `${innerWidth - r.right}px`
    }
    // On a narrow phone the panel is wider than the space left of the button: slide it back on screen once it has a size.
    const keepOnScreen = (e: Event) => {
      if ((e as ToggleEvent).newState !== 'open') return
      // offsetWidth, not the bounding box: the panel is still scaled down as it opens.
      const right = parseFloat(p.style.right)
      const left = innerWidth - right - p.offsetWidth
      if (left < 8) p.style.right = `${right + left - 8}px`
    }
    p.addEventListener('beforetoggle', place)
    p.addEventListener('toggle', keepOnScreen)
    return () => { p.removeEventListener('beforetoggle', place); p.removeEventListener('toggle', keepOnScreen) }
  }, [])

  return (
    <>
      <button
        ref={btn}
        type="button"
        popoverTarget="b-menu"
        className="ml-auto inline-flex min-h-11 shrink-0 min-w-11 items-center justify-center gap-2 rounded-full bg-umber text-sm font-bold text-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] sm:px-4"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        {/* Phones show the icon alone so the bar keeps its one row; the word is still read out. */}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </button>
      <div ref={panel} id="b-menu" popover="auto" className="b-menu gloss">
        <nav aria-label={navLabel}>
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} aria-current={l.current} onClick={() => panel.current?.hidePopover()}>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  )
}

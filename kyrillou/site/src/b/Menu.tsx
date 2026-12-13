'use client'
import { useEffect, useRef } from 'react'

export type NavLink = { href: string; label: string; current?: 'page' | 'true' }

/** Tablets only (md–lg): the shop and the four sections behind one button, in a native popover that grows out from under it. */
export default function Menu({ label, links }: { label: string; links: NavLink[] }) {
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
    p.addEventListener('beforetoggle', place)
    return () => p.removeEventListener('beforetoggle', place)
  }, [])

  return (
    <>
      <button
        ref={btn}
        type="button"
        popoverTarget="b-menu"
        className="ml-auto hidden min-h-11 items-center gap-2 rounded-full bg-umber px-4 text-sm font-bold text-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] md:inline-flex lg:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        {label}
      </button>
      <div ref={panel} id="b-menu" popover="auto" className="b-menu gloss">
        <ul>
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} aria-current={l.current} onClick={() => panel.current?.hidePopover()}>{l.label}</a>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

type Props = {
  links: { id: string; label: string }[]
  navLabel: string
  menu: string
  close: string
  brand: ReactNode
  children: ReactNode
}

/**
 * Full-screen menu for narrow screens, on the native modal <dialog>: it traps focus, Esc closes it
 * and focus goes back to the button. Also marks the section in view on every [data-nav] link.
 */
export default function Menu({ links, navLabel, menu, close, brand, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const d = dialog.current!
    const onClose = () => setOpen(false)
    d.addEventListener('close', onClose)
    const wide = matchMedia('(min-width: 48rem)')
    const onWide = () => wide.matches && d.close()
    wide.addEventListener('change', onWide)

    // The current section is the one crossing the middle of the viewport.
    const navLinks = document.querySelectorAll<HTMLAnchorElement>('[data-nav] a')
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          for (const a of navLinks)
            if (a.hash === `#${e.target.id}`)
              e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const { id } of links) {
      const section = document.getElementById(id)
      if (section) io.observe(section)
    }
    return () => {
      d.removeEventListener('close', onClose)
      wide.removeEventListener('change', onWide)
      io.disconnect()
    }
  }, [links])

  const show = () => {
    dialog.current!.showModal()
    closeButton.current!.focus()
    setOpen(true)
  }

  return (
    <>
      <button type="button" className="menu-btn" aria-label={menu} aria-expanded={open} aria-controls="menu" onClick={show}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M3 8.5h18M3 15.5h18" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      <dialog
        id="menu"
        ref={dialog}
        className="menu"
        aria-label={menu}
        // A tap on any link, or on the panel outside its content, closes the menu.
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest('a')) dialog.current!.close()
        }}
      >
        <div className="menu-top">
          {brand}
          <button type="button" ref={closeButton} className="menu-btn" aria-label={close} onClick={() => dialog.current!.close()}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </div>
        <nav data-nav aria-label={navLabel}>
          <ul>{links.map((l) => <li key={l.id}><a href={`#${l.id}`}>{l.label}</a></li>)}</ul>
        </nav>
        <div className="menu-info">{children}</div>
      </dialog>
    </>
  )
}

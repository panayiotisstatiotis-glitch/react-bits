'use client'
import { useEffect } from 'react'

/**
 * The rows of `list` sharpen as they cross the middle of the viewport (site.css blurs rows of a
 * [data-band] list outside it). Off under reduced motion; without JS nothing is ever blurred.
 */
export default function FocusBand({ list }: { list: string }) {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(list)
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute('data-in', e.isIntersecting)), {
      rootMargin: '-35% 0px -35% 0px',
    })
    el.querySelectorAll(':scope > li').forEach((li) => io.observe(li))
    el.setAttribute('data-band', '')
    return () => {
      io.disconnect()
      el.removeAttribute('data-band')
    }
  }, [list])
  return null
}

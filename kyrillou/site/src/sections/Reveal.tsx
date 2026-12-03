'use client'
import { useEffect } from 'react'

/**
 * Photos marked data-reveal wipe in and sharpen as they come into view (see site.css). Photos already
 * on screen when the page loads are left alone, and so is everything under reduced motion or without JS.
 */
export default function Reveal() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement
        // The first report says where each photo starts: on screen it stays as it is, off screen it waits.
        if (e.isIntersecting) {
          if (el.dataset.reveal === 'out') el.dataset.reveal = 'in'
          io.unobserve(el)
        } else el.dataset.reveal = 'out'
      }
    })
    document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return null
}

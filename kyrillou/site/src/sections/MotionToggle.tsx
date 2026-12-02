'use client'
import { useEffect, useState } from 'react'
import { MOTION_EVENT } from '../scene/motion.ts'

const KEY = 'kyrillou:motion'

/**
 * Pauses the motion that plays by itself (WCAG 2.2.2): the ambient video, the film grain, and the
 * opening's dust and idle drift. Remembered per viewer. Rendered once JS runs (it would do nothing
 * without it); hidden under reduced motion, where none of that plays.
 */
export default function MotionToggle({ pause, play }: { pause: string; play: string }) {
  const [paused, setPaused] = useState<boolean | null>(null)
  useEffect(() => {
    let stored = false
    try {
      stored = localStorage.getItem(KEY) === 'paused'
    } catch {}
    setPaused(stored)
  }, [])
  useEffect(() => {
    if (paused === null) return
    document.documentElement.classList.toggle('motion-paused', paused)
    window.dispatchEvent(new Event(MOTION_EVENT))
  }, [paused])
  if (paused === null) return null
  const toggle = () => {
    try {
      localStorage.setItem(KEY, paused ? 'playing' : 'paused')
    } catch {}
    setPaused(!paused)
  }
  return (
    <button type="button" className="motion-toggle" onClick={toggle}>
      {paused ? play : pause}
    </button>
  )
}

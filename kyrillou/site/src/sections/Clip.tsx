'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CLIP, photoSize, photoWidths } from '../content/photos.ts'

/**
 * The walk into the shop: the still shows first and the muted loop starts once the opening has
 * come into focus, only while on screen. Still only under reduced motion or data saver.
 */
export default function Clip({ pause, play, style }: { pause: string; play: string; style?: CSSProperties }) {
  const video = useRef<HTMLVideoElement>(null)
  const paused = useRef(false)
  const [state, setState] = useState<'still' | 'playing' | 'paused'>('still')

  useEffect(() => {
    const v = video.current!
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (saveData || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let visible = false
    let focused = v.getAnimations().length === 0
    const sync = () => {
      if (visible && focused && !paused.current) v.play().then(() => setState('playing'), () => {})
      else v.pause()
    }
    const onFocused = () => {
      focused = true
      sync()
    }
    v.addEventListener('animationend', onFocused)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      sync()
    })
    io.observe(v)
    return () => {
      io.disconnect()
      v.removeEventListener('animationend', onFocused)
    }
  }, [])

  const toggle = () => {
    const v = video.current!
    paused.current = !paused.current
    if (paused.current) {
      v.pause()
      setState('paused')
    } else v.play().then(() => setState('playing'), () => {})
  }

  const { width, height } = photoSize(CLIP.crop)
  return (
    <div className="frame focus clip" style={style}>
      <video
        ref={video}
        muted
        loop
        playsInline
        preload="none"
        poster={`/photos/${CLIP.id}-poster-${photoWidths(CLIP.crop).at(-1)}.webp`}
        width={width}
        height={height}
        aria-hidden="true"
      >
        <source src={`/video/${CLIP.id}.webm`} type="video/webm" />
        <source src={`/video/${CLIP.id}.mp4`} type="video/mp4" />
      </video>
      {state !== 'still' && (
        <button type="button" className="clip-toggle" onClick={toggle}>{state === 'playing' ? pause : play}</button>
      )}
    </div>
  )
}

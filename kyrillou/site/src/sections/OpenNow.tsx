'use client'
import { useEffect, useState } from 'react'
import { openStatus } from '../lib/hours.ts'
import type { Dict } from '../i18n/index.ts'

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export default function OpenNow({ t }: { t: Dict }) {
  const [text, setText] = useState(t.openNow.server)
  useEffect(() => {
    const tick = () => {
      const s = openStatus(new Date())
      if (s.open) return setText(t.openNow.open.replace('{time}', s.closesAt))
      const when =
        s.when === 'today' ? t.openNow.today : s.when === 'tomorrow' ? t.openNow.tomorrow : t.days[WEEK.indexOf(s.when)]
      setText(t.openNow.closed.replace('{when}', when).replace('{time}', s.opensAt))
    }
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [t])
  return <p className="open-now" data-open-now aria-live="polite">{text}</p>
}

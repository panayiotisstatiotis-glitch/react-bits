'use client'
import { useEffect, useState } from 'react'
import { openStatus } from '../lib/hours.ts'
import type { Dict } from '../i18n/index.ts'

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export default function OpenNow({ strings, days }: { strings: Dict['openNow']; days: string[] }) {
  const [text, setText] = useState(strings.server)
  useEffect(() => {
    const tick = () => {
      const s = openStatus(new Date())
      if (s.open) return setText(strings.open.replace('{time}', s.closesAt))
      const when =
        s.when === 'today' ? strings.today : s.when === 'tomorrow' ? strings.tomorrow : days[WEEK.indexOf(s.when)]
      setText(strings.closed.replace('{when}', when).replace('{time}', s.opensAt))
    }
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [strings, days])
  return <p className="open-now" data-open-now aria-live="polite">{text}</p>
}

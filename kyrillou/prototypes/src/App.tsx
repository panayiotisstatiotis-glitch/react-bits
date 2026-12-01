import { useEffect, useState } from 'react'
import { Darkroom } from './concepts/Darkroom'
import { EyeChart } from './concepts/EyeChart'
import { PaphosLight } from './concepts/PaphosLight'

const CONCEPTS = {
  darkroom: {
    letter: 'A',
    name: 'Darkroom',
    line: 'One frame in warm studio light. The lens mists, clears, and you fly through it.',
    Component: Darkroom,
  },
  'eye-chart': {
    letter: 'B',
    name: 'Eye chart',
    line: 'An eye chart in the dark. Only the part behind the lenses is sharp, until you look through them.',
    Component: EyeChart,
  },
  'paphos-light': {
    letter: 'C',
    name: 'Paphos light',
    line: 'Late sun through shutters. The lenses throw light onto the wall.',
    Component: PaphosLight,
  },
} as const
type Id = keyof typeof CONCEPTS

const readHash = (): Id => {
  const k = window.location.hash.slice(1)
  return k in CONCEPTS ? (k as Id) : 'darkroom'
}

export function App() {
  const [id, setId] = useState<Id>(readHash)
  useEffect(() => {
    const on = () => setId(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const active = CONCEPTS[id]
  const Concept = active.Component
  return (
    <>
      <header className="picker">
        <p className="brand">
          Kyrillou Eyecare <span>Opening studies</span>
        </p>
        <nav aria-label="Opening designs">
          {(Object.keys(CONCEPTS) as Id[]).map((k) => (
            <a key={k} href={`#${k}`} aria-current={k === id ? 'page' : undefined}>
              <b>{CONCEPTS[k].letter}</b> {CONCEPTS[k].name}
            </a>
          ))}
        </nav>
        <p className="line">{active.line}</p>
      </header>
      <main>
        <Concept key={id} />
      </main>
    </>
  )
}

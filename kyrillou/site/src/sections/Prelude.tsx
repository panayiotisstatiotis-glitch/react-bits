import type { CSSProperties } from 'react'
import { SHOP } from '../lib/shop.ts'

const [NAME, SUB] = SHOP.name.split(' ')
const LENS_L = 'M100 18A68 68 0 1 1 100 154A68 68 0 1 1 100 18Z'
const LENS_R = 'M300 18A68 68 0 1 1 300 154A68 68 0 1 1 300 18Z'

/** One span per letter, so the name can be spelled out (site.css, "Prelude"). */
const Letters = ({ text }: { text: string }) => [...text].map((c, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{c}</span>)

/**
 * The prelude over the photo strip: a pair of glasses drawn in SVG on a dark veil, the real photos showing
 * through the lenses and the shop's name spelled above. Scrolling zooms through the left lens until the veil
 * is gone. CSS only (site.css, "Prelude"); without scroll-driven animations or under reduced motion it is
 * never shown and the opening is as it was.
 */
export default function Veil({ cue, lang }: { cue: string; lang?: string }) {
  return (
    <div className="veil" aria-hidden="true">
      <p className="veil-name" lang={lang}>
        <span className="veil-big"><Letters text={NAME} /></span>
        <span className="veil-small"><Letters text={SUB} /></span>
      </p>
      <svg className="glasses" viewBox="0 0 400 160">
        <g className="zoom">
          <path className="dark" fillRule="evenodd" d={`M-4000-4000H4400V4160H-4000Z${LENS_L}${LENS_R}`} />
          <g className="rim">
            <path pathLength={1} d={LENS_L} />
            <path pathLength={1} d={LENS_R} />
            <path pathLength={1} d="M155.7 47C175 30 225 30 244.3 47" />
            <path pathLength={1} d="M44.3 47C32 42 20 40 6 41" />
            <path pathLength={1} d="M355.7 47C368 42 380 40 394 41" />
          </g>
        </g>
      </svg>
      <p className="veil-cue"><span>{cue}</span></p>
    </div>
  )
}

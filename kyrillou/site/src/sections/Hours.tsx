import { HOURS } from '../lib/hours.ts'
import type { Dict } from '../i18n/index.ts'

const ORDER = [1, 2, 3, 4, 5, 6, 0] as const // Monday first

export function HoursRows({ t, short }: { t: Dict; short?: boolean }) {
  return ORDER.map((d, i) => {
    const day = t.days[i]
    return (
      <tr key={d}>
        <th scope="row">{short ? day.slice(0, 3) : day}</th>
        <td>
          {HOURS[d].length
            ? HOURS[d].map(([a, b]) => <span key={a}>{`${a}–${b}`}</span>)
            : t.closed}
        </td>
      </tr>
    )
  })
}

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

const DAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const FULL: Array<[string, string]> = [['09:00', '13:00'], ['15:00', '19:00']];

// 0 = Sunday
export const HOURS: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, Array<[string, string]>> = {
  0: [],
  1: FULL,
  2: FULL,
  3: [['09:00', '13:00']],
  4: FULL,
  5: FULL,
  6: [['09:00', '14:00']],
};

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; opensAt: string; when: 'today' | 'tomorrow' | Weekday };

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Nicosia',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function openStatus(now: Date): OpenStatus {
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  // numeric parts, not locale weekday names, so ICU variants cannot break it
  const day = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  const t = `${p.hour}:${p.minute}`; // zero-padded, so string comparison is time order

  for (const [from, to] of HOURS[day as 0]) {
    if (t >= from && t < to) return { open: true, closesAt: to };
    if (t < from) return { open: false, opensAt: from, when: 'today' };
  }
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    if (HOURS[d as 0].length) {
      return { open: false, opensAt: HOURS[d as 0][0][0], when: i === 1 ? 'tomorrow' : DAYS[d] };
    }
  }
  throw new Error('no opening hours');
}

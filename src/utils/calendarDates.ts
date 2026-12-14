/** Calendar maths on "YYYY-MM-DD" strings (no time zone involved). */

const pad = (n: number) => String(n).padStart(2, '0');

const parse = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};
const fmt = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Today on this phone. */
export function todayYmd(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate(),
  )}`;
}

export function addDaysYmd(d: string, n: number) {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
}

/** Monday of the week `d` is in. */
export function mondayOf(d: string) {
  const dow = (parse(d).getUTCDay() + 6) % 7; // Mon = 0
  return addDaysYmd(d, -dow);
}

export function firstOfMonth(d: string) {
  return `${d.slice(0, 7)}-01`;
}

export function addMonths(d: string, n: number) {
  const x = parse(firstOfMonth(d));
  x.setUTCMonth(x.getUTCMonth() + n);
  return fmt(x);
}

export function lastOfMonth(d: string) {
  return addDaysYmd(addMonths(d, 1), -1);
}

export function dayOfMonth(d: string) {
  return Number(d.slice(8, 10));
}

/** Mon = 0 … Sun = 6 */
export function weekdayIndex(d: string) {
  return (parse(d).getUTCDay() + 6) % 7;
}

const label = (d: string, o: Intl.DateTimeFormatOptions) =>
  parse(d).toLocaleDateString('en-AU', { timeZone: 'UTC', ...o });

/** "Mon" */
export const weekdayShort = (d: string) => label(d, { weekday: 'short' });
/** "Mon 14 Dec" */
export const dayLabel = (d: string) =>
  label(d, { weekday: 'short', day: 'numeric', month: 'short' });
/** "December 2026" */
export const monthLabel = (d: string) =>
  label(d, { month: 'long', year: 'numeric' });
/** "14 – 20 Dec 2026" */
export function weekLabel(monday: string) {
  const sun = addDaysYmd(monday, 6);
  const sameMonth = monday.slice(0, 7) === sun.slice(0, 7);
  const a = label(
    monday,
    sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' },
  );
  return `${a} – ${label(sun, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
}

/** "18:00" → "6:00pm" */
export function hhmmLabel(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)}${h < 12 ? 'am' : 'pm'}`;
}

/** "in 1 h 20 m", "in 12 min", "now" */
export function untilLabel(iso: string, now = Date.now()) {
  const mins = Math.round((Date.parse(iso) - now) / 60_000);
  if (mins <= 0) return 'now';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 24) return `in ${Math.round(h / 24)} day${h >= 36 ? 's' : ''}`;
  return m ? `in ${h} h ${m} m` : `in ${h} h`;
}

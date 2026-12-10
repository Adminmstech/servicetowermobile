const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `iso` is YYYY-MM-DD in local time – the API's `date` format. */
export type Day = { dow: string; num: number; mon: string; label: string; iso: string };

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The next `count` days, starting `offset` days from today (default: tomorrow). */
export function upcomingDays(count = 6, offset = 1, from = new Date()): Day[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from);
    d.setDate(d.getDate() + i + offset);
    return { dow: DOW[d.getDay()], num: d.getDate(), mon: MON[d.getMonth()], label: `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`, iso: isoDate(d) };
  });
}

/** Whole dollars typed by the user → cents for the API. */
export const toCents = (dollars: string) => Math.round((parseFloat(dollars.replace(/[^0-9.]/g, '')) || 0) * 100);

/**
 * Local preview of an amount the user is still editing (before the API returns its own `label`).
 * Anything already saved is shown with the API's label instead.
 */
export const centsPreview = (cents: number) =>
  '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const initials = (first: string, last = '') => ((first[0] ?? '') + (last[0] ?? '')).toUpperCase() || 'ME';

/** "now", "5m", "3h", "2d", then a short date. */
export function timeAgo(iso: string | Date, now = Date.now()): string {
  const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

/** "9:41am" for chat bubbles. */
export function clockTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}

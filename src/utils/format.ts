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

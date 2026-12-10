import { Linking, NativeModules, Platform } from 'react-native';

export type CalendarEvent = { title: string; startsAt: string; endsAt: string; location?: string };

/** Google Calendar web "add event" link – used when there's no native module (iOS for now). */
function webUrl(c: CalendarEvent) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const qs = ['action=TEMPLATE', `text=${encodeURIComponent(c.title)}`, `dates=${stamp(c.startsAt)}/${stamp(c.endsAt)}`]
    .concat(c.location ? [`location=${encodeURIComponent(c.location)}`] : [])
    .join('&');
  return `https://calendar.google.com/calendar/render?${qs}`;
}

/**
 * Opens the phone's calendar on a pre-filled event (Android: native insert screen, no permission needed).
 * iOS TODO: add an EventKitUI module; until then the web link is used.
 */
export async function addToCalendar(c: CalendarEvent) {
  const native = NativeModules.TMCalendar as
    | { addEvent(title: string, startMs: number, endMs: number, location: string | null): Promise<boolean> }
    | undefined;
  if (Platform.OS === 'android' && native) {
    try {
      return await native.addEvent(c.title, Date.parse(c.startsAt), Date.parse(c.endsAt), c.location ?? null);
    } catch {
      // No calendar app – fall back to the web link.
    }
  }
  return Linking.openURL(webUrl(c));
}

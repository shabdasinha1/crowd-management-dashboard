// Offset of a timezone from UTC at a given instant, in ms.
function zoneOffset(utc: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(utc);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utc / 1000) * 1000;
}

/** YYYY-MM-DD as seen in the given timezone. */
export function dayIn(timeZone: string, utc = Date.now()): string {
  return new Date(utc + zoneOffset(utc, timeZone)).toISOString().slice(0, 10);
}

function midnight(day: string, timeZone: string): number {
  const guess = Date.parse(`${day}T00:00:00Z`);
  // Second pass picks up the right offset when a DST change falls in between.
  const first = guess - zoneOffset(guess, timeZone);
  return guess - zoneOffset(first, timeZone);
}

export function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);
}

/** UTC range covering a site-local day, cut off at `now`. */
export function dayRange(day: string, timeZone: string, now = Date.now()) {
  const fromUtc = midnight(day, timeZone);
  const end = midnight(shiftDay(day, 1), timeZone) - 1;
  return { fromUtc, toUtc: Math.max(fromUtc, Math.min(end, now)) };
}

export const clock = (utc: number | null | undefined, timeZone: string) =>
  utc == null ? '--' : new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit' }).format(utc);

export function duration(minutes: number | null | undefined): string {
  if (minutes == null) return '--';
  const seconds = Math.round(minutes * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}min ${pad(seconds % 60)}sec`;
}

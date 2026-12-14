// Swagger leaves the occupancy, demographics and login responses undocumented,
// so these helpers accept the usual field names.
type Row = Record<string, unknown>;

const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);

export function rows(body: unknown): Row[] {
  if (Array.isArray(body)) return body.filter(isRow);
  if (!isRow(body)) return [];
  for (const key of ['buckets', 'data', 'series', 'timeline', 'results', 'records']) {
    const found = rows(body[key]);
    if (found.length) return found;
  }
  return [];
}

export function pick(row: Row, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

const TIME_KEYS = ['utc', 'timestampUtc', 'timestamp', 'bucketUtc', 'hourUtc', 'fromUtc', 'ts', 'time', 'hour'];

function timeOf(row: Row): number | string {
  for (const key of TIME_KEYS) {
    const value = row[key];
    if (typeof value === 'number' || typeof value === 'string') return value;
  }
  return '';
}

export const occupancySeries = (body: unknown) =>
  rows(body).map((r) => ({
    time: timeOf(r),
    occupancy: Math.round(pick(r, ['occupancy', 'avgOccupancy', 'averageOccupancy', 'average', 'avg', 'count', 'value']) ?? 0),
  }));

export const demographicSeries = (body: unknown) =>
  rows(body).map((r) => ({
    time: timeOf(r),
    male: pick(r, ['male', 'maleCount', 'males', 'Male']) ?? 0,
    female: pick(r, ['female', 'femaleCount', 'females', 'Female']) ?? 0,
  }));

export function tokenOf(body: unknown): string | undefined {
  if (!isRow(body)) return undefined;
  for (const key of ['token', 'accessToken', 'access_token', 'jwt']) {
    if (typeof body[key] === 'string') return body[key] as string;
  }
  return tokenOf(body.data);
}

/** Percentage change, or null when there is no baseline. */
export const change = (current?: number, previous?: number) =>
  current == null || !previous ? null : Math.round(((current - previous) / previous) * 100);

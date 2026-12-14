import { tokenOf } from './normalize';

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'https://hiring-dev.internal.kloudspot.com';
const TOKEN_KEY = 'crowd.token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

export interface Site {
  siteId: string;
  name: string;
  timezone: string;
  city?: string;
}

export interface Range {
  siteId: string;
  fromUtc: number;
  toUtc: number;
}

export interface EntryRecord {
  personId: string;
  personName: string;
  gender?: string;
  zoneName?: string;
  entryUtc: number;
  exitUtc: number | null;
  dwellMinutes: number | null;
}

export interface EntryPage {
  totalRecords: number;
  totalPages: number;
  pageNumber: number;
  records: EntryRecord[];
}

async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  }).catch((e) => {
    if (signal?.aborted) throw e;
    // Gateway timeouts come back without CORS headers, so fetch only reports a network error.
    throw new Error('The server did not respond. Please try again.');
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
    throw new Error(data?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export async function login(email: string, password: string) {
  const token = tokenOf(await request('/api/auth/login', { email, password }));
  if (!token) throw new Error('Login succeeded but no token was returned');
  sessionStorage.setItem(TOKEN_KEY, token);
}

export const api = {
  sites: (s?: AbortSignal) => request<Site[]>('/api/sites', undefined, s),
  footfall: (r: Range, s?: AbortSignal) => request<{ footfall: number }>('/api/analytics/footfall', r, s),
  dwell: (r: Range, s?: AbortSignal) => request<{ avgDwellMinutes: number }>('/api/analytics/dwell', r, s),
  occupancy: (r: Range, s?: AbortSignal) => request<unknown>('/api/analytics/occupancy', r, s),
  demographics: (r: Range, s?: AbortSignal) => request<unknown>('/api/analytics/demographics', r, s),
  entries: (r: Range & { pageNumber: number; pageSize: number }, s?: AbortSignal) =>
    request<EntryPage>('/api/analytics/entry-exit', r, s),
};

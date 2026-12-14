import { describe, expect, it } from 'vitest';
import { dayRange, duration, shiftDay } from './time';
import { change, demographicSeries, occupancySeries, tokenOf } from './normalize';

describe('time', () => {
  it('converts a site-local day to a UTC range', () => {
    const { fromUtc, toUtc } = dayRange('2026-03-01', 'Asia/Dubai', Date.parse('2026-04-01T00:00:00Z'));
    expect(new Date(fromUtc).toISOString()).toBe('2026-02-28T20:00:00.000Z');
    expect(new Date(toUtc).toISOString()).toBe('2026-03-01T19:59:59.999Z');
  });

  it('handles a DST day', () => {
    const { fromUtc, toUtc } = dayRange('2026-03-08', 'America/New_York', Date.parse('2026-04-01T00:00:00Z'));
    expect((toUtc - fromUtc + 1) / 3_600_000).toBe(23);
  });

  it('clamps today to now and formats durations', () => {
    const now = Date.parse('2026-03-01T10:00:00Z');
    expect(dayRange('2026-03-01', 'UTC', now).toUtc).toBe(now);
    expect(duration(8.5)).toBe('08min 30sec');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('normalize', () => {
  it('reads nested series and tokens', () => {
    expect(occupancySeries({ buckets: [{ utc: 1, occupancy: 5 }] })).toEqual([{ time: 1, occupancy: 5 }]);
    expect(demographicSeries([{ hour: '08:00', male: 2, female: 3 }])).toEqual([{ time: '08:00', male: 2, female: 3 }]);
    expect(tokenOf({ data: { accessToken: 'x' } })).toBe('x');
  });

  it('has no change without a baseline', () => {
    expect(change(5, 0)).toBeNull();
    expect(change(11, 10)).toBe(10);
  });
});

import { describe, expect, it } from 'vitest';
import { splitEvenly } from './daily';
import { daysInJalaliMonth, daysOfJalaliMonth, jalaliDayOf, startOfJalaliMonth } from './jalali';

describe('Jalali days', () => {
  it('finds the first day of a month', () => {
    expect(startOfJalaliMonth({ year: 1405, month: 1 }).toISOString().slice(0, 10)).toBe('2026-03-21');
    expect(startOfJalaliMonth({ year: 1405, month: 9 }).toISOString().slice(0, 10)).toBe('2026-11-22');
    for (let m = 1; m <= 12; m++) expect(jalaliDayOf(startOfJalaliMonth({ year: 1410, month: m }))).toEqual({ year: 1410, month: m, day: 1 });
  });

  it('knows month lengths, including leap-year Esfand', () => {
    expect(daysInJalaliMonth({ year: 1405, month: 1 })).toBe(31);
    expect(daysInJalaliMonth({ year: 1405, month: 6 })).toBe(31);
    expect(daysInJalaliMonth({ year: 1405, month: 7 })).toBe(30);
    expect(daysInJalaliMonth({ year: 1403, month: 12 })).toBe(30); // leap year
    expect(daysInJalaliMonth({ year: 1404, month: 12 })).toBe(29);
  });

  it('is consistent over 40 years: every month starts on day 1 and years have 365/366 days', () => {
    for (let y = 1400; y < 1440; y++) {
      let total = 0;
      for (let m = 1; m <= 12; m++) {
        expect(jalaliDayOf(startOfJalaliMonth({ year: y, month: m }))).toEqual({ year: y, month: m, day: 1 });
        total += daysInJalaliMonth({ year: y, month: m });
      }
      expect([365, 366]).toContain(total);
    }
  });

  it('lists days with weekdays', () => {
    const days = daysOfJalaliMonth({ year: 1405, month: 1 });
    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ day: 1, label: '۱ فروردین ۱۴۰۵', weekday: 'شنبه', isFriday: false });
    expect(days[6]).toMatchObject({ weekday: 'جمعه', isFriday: true });
  });
});

describe('splitEvenly', () => {
  it('splits into whole toman that add up exactly', () => {
    const parts = splitEvenly(302_154_580n, 31);
    expect(parts).toHaveLength(31);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(302_154_580n);
    expect(parts[0] - parts[30] <= 1n).toBe(true);
    expect(splitEvenly(10n, 3)).toEqual([4n, 3n, 3n]);
    expect(splitEvenly(0n, 30).every((x) => x === 0n)).toBe(true);
  });
});

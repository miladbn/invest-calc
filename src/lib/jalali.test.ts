import { describe, expect, it } from 'vitest';
import { addMonths, formatJalali, isValidJalaliMonth, jalaliMonthOf, monthDate, simulationMonthOf } from './jalali';
import { deflator, toNominal, toReal } from './inflation';

describe('jalali months', () => {
  it('converts Gregorian dates to Jalali months', () => {
    expect(jalaliMonthOf(new Date(Date.UTC(2026, 2, 21, 12)))).toEqual({ year: 1405, month: 1 }); // 1 Farvardin 1405
    expect(jalaliMonthOf(new Date(Date.UTC(2026, 11, 7, 12)))).toEqual({ year: 1405, month: 9 }); // 16 Azar 1405
    expect(jalaliMonthOf(new Date(Date.UTC(2026, 2, 19, 12)))).toEqual({ year: 1404, month: 12 }); // 28 Esfand 1404
  });

  it('adds simulation months with year roll-over', () => {
    const start = { year: 1405, month: 9 };
    expect(addMonths(start, 1)).toEqual({ year: 1405, month: 9 });
    expect(addMonths(start, 4)).toEqual({ year: 1405, month: 12 });
    expect(addMonths(start, 5)).toEqual({ year: 1406, month: 1 });
    expect(addMonths(start, 360)).toEqual({ year: 1435, month: 8 });
  });

  it('formats in Persian', () => {
    expect(formatJalali({ year: 1412, month: 7 })).toBe('مهر ۱۴۱۲');
    expect(monthDate({ year: 1405, month: 1 }, 12)).toBe('اسفند ۱۴۰۵');
  });

  it('maps a calendar month back to a simulation month', () => {
    const start = { year: 1405, month: 9 };
    expect(simulationMonthOf(start, { year: 1405, month: 9 })).toBe(1);
    expect(simulationMonthOf(start, { year: 1406, month: 12 })).toBe(16);
    expect(simulationMonthOf(start, { year: 1405, month: 8 })).toBeNull();
  });

  it('validates stored values', () => {
    expect(isValidJalaliMonth({ year: 1405, month: 12 })).toBe(true);
    expect(isValidJalaliMonth({ year: 1405, month: 13 })).toBe(false);
    expect(isValidJalaliMonth({ year: 1405.5, month: 1 })).toBe(false);
    expect(isValidJalaliMonth('1405-01')).toBe(false);
  });
});

describe('inflation', () => {
  it('deflates by the yearly rate', () => {
    expect(deflator(12, 0)).toBe(1);
    expect(deflator(12, 25)).toBeCloseTo(0.8);
    expect(deflator(24, 25)).toBeCloseTo(0.64);
    expect(toReal(1_000_000n, 12, 25)).toBeCloseTo(800_000);
    expect(toNominal(800_000, 12, 25)).toBeCloseTo(1_000_000);
  });
});

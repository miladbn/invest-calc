/** Month-level Jalali (Solar Hijri) calendar helpers. Only months are needed, so no day math. */

export interface JalaliMonth {
  year: number;
  /** 1..12 (فروردین = 1) */
  month: number;
}

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const JALALI_YEAR_RANGE = { min: 1300, max: 1500 } as const;

const fa = (n: number) => n.toLocaleString('fa-IR', { useGrouping: false });

/** The Jalali month containing `date` (uses the built-in Persian calendar). */
export function jalaliMonthOf(date: Date): JalaliMonth {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: 'numeric', timeZone: 'Asia/Tehran' }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  return { year, month };
}

export function currentJalaliMonth(): JalaliMonth {
  return jalaliMonthOf(new Date());
}

/** The calendar month of simulation month `m` (1-based) when month 1 is `start`. */
export function addMonths(start: JalaliMonth, m: number): JalaliMonth {
  const index = start.year * 12 + (start.month - 1) + (m - 1);
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** e.g. "مهر ۱۴۱۲" */
export function formatJalali(j: JalaliMonth): string {
  return `${JALALI_MONTH_NAMES[j.month - 1]} ${fa(j.year)}`;
}

/** e.g. simulation month 87 → "اسفند ۱۴۱۲" */
export function monthDate(start: JalaliMonth, m: number): string {
  return formatJalali(addMonths(start, m));
}

export function isValidJalaliMonth(raw: unknown): raw is JalaliMonth {
  if (!raw || typeof raw !== 'object') return false;
  const { year, month } = raw as Record<string, unknown>;
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    (year as number) >= JALALI_YEAR_RANGE.min &&
    (year as number) <= JALALI_YEAR_RANGE.max &&
    (month as number) >= 1 &&
    (month as number) <= 12
  );
}

/** Simulation month (1-based) that falls in the given calendar month, or null if before the start. */
export function simulationMonthOf(start: JalaliMonth, target: JalaliMonth): number | null {
  const m = target.year * 12 + target.month - (start.year * 12 + start.month) + 1;
  return m >= 1 ? m : null;
}

// ---------- Day-level helpers (used for the daily income view) ----------

export interface JalaliDay extends JalaliMonth {
  day: number;
}

const DAY_MS = 86_400_000;
const dayParts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  timeZone: 'Asia/Tehran',
});
const weekdayFormat = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', timeZone: 'Asia/Tehran' });

export function jalaliDayOf(date: Date): JalaliDay {
  const p = dayParts.formatToParts(date);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** Day number within a Jalali year: the first six months have 31 days, the rest 30 (Esfand 29/30). */
const dayOfYear = (month: number, day: number) => (month <= 7 ? (month - 1) * 31 : 186 + (month - 7) * 30) + day;

/** Gregorian date (12:00 UTC, i.e. afternoon in Tehran) of the first day of a Jalali month. */
export function startOfJalaliMonth(j: JalaliMonth): Date {
  // Start from an estimate and correct it until the calendar agrees.
  let t = Date.UTC(j.year + 621, 2, 21, 12) + Math.round((j.month - 1) * 30.44) * DAY_MS;
  for (let i = 0; i < 12; i++) {
    const p = jalaliDayOf(new Date(t));
    const diff = (p.year - j.year) * 365 + dayOfYear(p.month, p.day) - dayOfYear(j.month, 1);
    if (diff === 0) break;
    t -= diff * DAY_MS;
  }
  return new Date(t);
}

/** 31 for the first six months, 30 for the next five, 29 or 30 for Esfand (leap years). */
export function daysInJalaliMonth(j: JalaliMonth): number {
  const next = addMonths(j, 2);
  return Math.round((startOfJalaliMonth(next).getTime() - startOfJalaliMonth(j).getTime()) / DAY_MS);
}

export interface CalendarDay {
  day: number;
  /** e.g. "۱ مهر ۱۴۱۰" */
  label: string;
  /** e.g. "شنبه" */
  weekday: string;
  /** Friday (the Iranian weekend). */
  isFriday: boolean;
}

/** Every day of a Jalali month with its weekday. */
export function daysOfJalaliMonth(j: JalaliMonth): CalendarDay[] {
  const start = startOfJalaliMonth(j).getTime();
  const n = daysInJalaliMonth(j);
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(start + i * DAY_MS);
    return {
      day: i + 1,
      label: `${fa(i + 1)} ${JALALI_MONTH_NAMES[j.month - 1]} ${fa(j.year)}`,
      weekday: weekdayFormat.format(date),
      isFriday: date.getUTCDay() === 5,
    };
  });
}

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

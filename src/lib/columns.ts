import type { MonthRecord } from './calculator';

export type ColumnKey =
  | 'month'
  | 'year'
  | 'contribution'
  | 'extraContribution'
  | 'unitsFromContribution'
  | 'activeUnits'
  | 'monthlyProfit'
  | 'unitsFromProfit'
  | 'contributionRemainder'
  | 'profitReserve'
  | 'totalUnits'
  | 'nextMonthlyProfit';

export interface ColumnDef {
  key: ColumnKey;
  label: string;
  kind: 'index' | 'money' | 'units';
  tone?: 'profit' | 'invest';
}

/** Monthly table columns, in display/export order. */
export const COLUMNS: ColumnDef[] = [
  { key: 'month', label: 'ماه', kind: 'index' },
  { key: 'year', label: 'سال', kind: 'index' },
  { key: 'contribution', label: 'واریزی ماه', kind: 'money', tone: 'invest' },
  { key: 'extraContribution', label: 'واریزی اضافه', kind: 'money', tone: 'invest' },
  { key: 'unitsFromContribution', label: 'واحد خریداری‌شده از واریزی', kind: 'units', tone: 'invest' },
  { key: 'activeUnits', label: 'واحدهای فعال', kind: 'units' },
  { key: 'monthlyProfit', label: 'سود همان ماه', kind: 'money', tone: 'profit' },
  { key: 'unitsFromProfit', label: 'واحد خریداری‌شده از سود', kind: 'units', tone: 'profit' },
  { key: 'contributionRemainder', label: 'باقی‌مانده واریزی', kind: 'money' },
  { key: 'profitReserve', label: 'ذخیره سود', kind: 'money' },
  { key: 'totalUnits', label: 'کل واحدها', kind: 'units' },
  { key: 'nextMonthlyProfit', label: 'سود ماه بعد', kind: 'money', tone: 'profit' },
];

export function cellValue(r: MonthRecord, key: ColumnKey): bigint | number {
  return r[key];
}

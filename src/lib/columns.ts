import type { InvestmentInputs, MonthRecord } from './calculator';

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
  | 'nextMonthlyProfit'
  | 'unitPrice'
  | 'profitPerUnit'
  | 'payout'
  | 'withdrawal'
  | 'unitsSold';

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

/** Columns shown only when the matching feature is used. */
const OPTIONAL_COLUMNS: { def: ColumnDef; when: (i: InvestmentInputs) => boolean; after: ColumnKey }[] = [
  { def: { key: 'unitPrice', label: 'قیمت واحد', kind: 'money' }, when: (i) => !!i.unitPriceGrowthPercent, after: 'year' },
  { def: { key: 'profitPerUnit', label: 'سود هر واحد', kind: 'money', tone: 'profit' }, when: (i) => !!i.profitGrowthPercent, after: 'year' },
  { def: { key: 'payout', label: 'سود پرداختی به شما', kind: 'money', tone: 'profit' }, when: (i) => !!i.payoutFromMonth, after: 'unitsFromProfit' },
  { def: { key: 'withdrawal', label: 'برداشت', kind: 'money' }, when: (i) => !!i.withdrawals?.length, after: 'unitsFromProfit' },
  { def: { key: 'unitsSold', label: 'واحد فروخته‌شده', kind: 'units' }, when: (i) => !!i.withdrawals?.length, after: 'unitsFromProfit' },
];

/** The table/export columns for these inputs: the fixed columns plus any optional ones in use. */
export function visibleColumns(inputs: InvestmentInputs): ColumnDef[] {
  const out = [...COLUMNS];
  for (const o of OPTIONAL_COLUMNS) {
    if (!o.when(inputs)) continue;
    const at = out.findIndex((c) => c.key === o.after);
    let i = at + 1;
    while (i < out.length && OPTIONAL_COLUMNS.some((x) => x.def.key === out[i].key)) i++;
    out.splice(i, 0, o.def);
  }
  return out;
}

export function cellValue(r: MonthRecord, key: ColumnKey): bigint | number {
  return r[key];
}

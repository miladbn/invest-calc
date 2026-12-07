import { millionToToman, type InvestmentInputs, type MonthRecord } from './calculator';
import { formatCompactToman } from './format';

export type MilestoneKind =
  | 'firstProfitUnit'
  | 'profitBeatsDeposit'
  | 'depositsEnd'
  | 'unitsDoubled'
  | 'profitThreshold'
  | 'assetsThreshold'
  | 'payoutStart';

export interface Milestone {
  key: string;
  kind: MilestoneKind;
  month: number;
  title: string;
  detail: string;
}

const PROFIT_THRESHOLDS = [10e6, 50e6, 100e6, 500e6, 1e9, 10e9].map(BigInt);
const ASSET_THRESHOLDS = [1e9, 10e9, 100e9, 1e12].map(BigInt);

/** Notable moments in a simulation, in chronological order. */
export function computeMilestones(records: MonthRecord[], inputs: InvestmentInputs): Milestone[] {
  const out: Milestone[] = [];
  const baseDeposit = millionToToman(inputs.monthlyInvestmentMillion);
  const totalMonths = records.length;
  let unitsFromDeposits = 0n;
  let seenProfitUnit = false;
  let seenBeats = false;
  let seenDoubled = false;
  const profitDone = new Set<bigint>();
  const assetsDone = new Set<bigint>();

  for (const r of records) {
    unitsFromDeposits += r.unitsFromContribution;

    if (!seenProfitUnit && r.unitsFromProfit > 0n) {
      seenProfitUnit = true;
      out.push({
        key: 'first-unit',
        kind: 'firstProfitUnit',
        month: r.month,
        title: 'اولین واحد از محل سود',
        detail: 'سودهای ذخیره‌شده به قیمت یک واحد رسید و اولین واحد خودکار خریده شد.',
      });
    }

    if (!seenBeats && baseDeposit > 0n && r.monthlyProfit >= baseDeposit) {
      seenBeats = true;
      out.push({
        key: 'beats-deposit',
        kind: 'profitBeatsDeposit',
        month: r.month,
        title: 'سود ماهانه از واریز ماهانه بیشتر شد',
        detail: `سود این ماه (${formatCompactToman(r.monthlyProfit)}) از مبلغ واریز ماهانه (${formatCompactToman(baseDeposit)}) بیشتر است.`,
      });
    }

    if (!seenDoubled && unitsFromDeposits > 0n && r.totalUnits >= 2n * unitsFromDeposits) {
      seenDoubled = true;
      out.push({
        key: 'doubled',
        kind: 'unitsDoubled',
        month: r.month,
        title: 'تعداد واحدها دو برابر شد',
        detail: 'واحدهای خریداری‌شده از سود به اندازه واحدهای خریداری‌شده از واریزی‌ها رسید.',
      });
    }

    for (const t of PROFIT_THRESHOLDS) {
      if (!profitDone.has(t) && r.monthlyProfit >= t) {
        profitDone.add(t);
        out.push({
          key: `profit-${t}`,
          kind: 'profitThreshold',
          month: r.month,
          title: `سود ماهانه به ${formatCompactToman(t)} رسید`,
          detail: `سود تولیدشده در این ماه: ${formatCompactToman(r.monthlyProfit)}`,
        });
      }
    }

    for (const t of ASSET_THRESHOLDS) {
      if (!assetsDone.has(t) && r.totalAssets >= t) {
        assetsDone.add(t);
        out.push({
          key: `assets-${t}`,
          kind: 'assetsThreshold',
          month: r.month,
          title: `دارایی به ${formatCompactToman(t)} رسید`,
          detail: `مجموع دارایی مدل‌شده: ${formatCompactToman(r.totalAssets)}`,
        });
      }
    }
  }

  if (inputs.depositMonths <= totalMonths) {
    out.push({
      key: 'deposits-end',
      kind: 'depositsEnd',
      month: inputs.depositMonths,
      title: 'پایان واریزهای ماهانه',
      detail: 'از ماه بعد فقط سودها دوباره سرمایه‌گذاری می‌شوند.',
    });
  }

  if (inputs.payoutFromMonth && inputs.payoutFromMonth <= totalMonths) {
    out.push({
      key: 'payout',
      kind: 'payoutStart',
      month: inputs.payoutFromMonth,
      title: 'شروع برداشت ماهانه سود',
      detail: 'از این ماه سود هر ماه به‌جای سرمایه‌گذاری مجدد، به شما پرداخت می‌شود.',
    });
  }

  return out.sort((a, b) => a.month - b.month);
}

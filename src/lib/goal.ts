import { simulate, type InvestmentInputs } from './calculator';
import { toReal } from './inflation';
import { LIMITS } from './inputs';

export interface GoalOptions {
  /** Yearly inflation, used when `real` is true. */
  inflationPercent?: number;
  /** Interpret the target in today's money. */
  real?: boolean;
}

/** Monthly income the portfolio produces after month `month` (nominal or in today's money). */
function incomeAfter(nextMonthlyProfit: bigint, month: number, opts: GoalOptions): number {
  return opts.real ? toReal(nextMonthlyProfit, month, opts.inflationPercent ?? 0) : Number(nextMonthlyProfit);
}

function finalIncome(inputs: InvestmentInputs, opts: GoalOptions): number {
  const { records } = simulate(inputs);
  const last = records[records.length - 1];
  return incomeAfter(last.nextMonthlyProfit, last.month, opts);
}

export type DepositGoalResult =
  | { status: 'ok'; monthlyMillion: number; income: number }
  | { status: 'impossible'; maxIncome: number };

/**
 * Smallest monthly deposit (in steps of 0.01 million = 10,000 toman) that makes the monthly income
 * after the last month at least `targetToman`, keeping every other setting as is.
 */
export function solveRequiredDeposit(inputs: InvestmentInputs, targetToman: number, opts: GoalOptions = {}): DepositGoalResult {
  const at = (hundredths: number) => finalIncome({ ...inputs, monthlyInvestmentMillion: hundredths / 100 }, opts);
  let lo = 1;
  let hi = Math.round(LIMITS.monthlyInvestmentMillion.max * 100);
  const maxIncome = at(hi);
  if (maxIncome < targetToman) return { status: 'impossible', maxIncome };
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (at(mid) >= targetToman) hi = mid;
    else lo = mid + 1;
  }
  return { status: 'ok', monthlyMillion: lo / 100, income: at(lo) };
}

export type TimeGoalResult =
  | { status: 'ok'; month: number; income: number }
  | { status: 'notReached'; maxMonths: number; income: number };

/** First month after which the monthly income reaches `targetToman` (searching up to 30 years). */
export function solveTimeToTarget(inputs: InvestmentInputs, targetToman: number, opts: GoalOptions = {}): TimeGoalResult {
  const maxYears = LIMITS.totalYears.max;
  const { records } = simulate({ ...inputs, totalYears: maxYears, depositMonths: Math.min(inputs.depositMonths, maxYears * 12) });
  for (const r of records) {
    const income = incomeAfter(r.nextMonthlyProfit, r.month, opts);
    if (income >= targetToman) return { status: 'ok', month: r.month, income };
  }
  const last = records[records.length - 1];
  return { status: 'notReached', maxMonths: maxYears * 12, income: incomeAfter(last.nextMonthlyProfit, last.month, opts) };
}

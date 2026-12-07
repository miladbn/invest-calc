import { describe, expect, it } from 'vitest';
import { simulate } from './calculator';
import { DEFAULT_INPUTS } from './inputs';
import { solveRequiredDeposit, solveTimeToTarget } from './goal';

const income = (monthly: number) => simulate({ ...DEFAULT_INPUTS, monthlyInvestmentMillion: monthly }).summary.finalMonthlyProfit;

describe('goal: required monthly deposit', () => {
  it('finds the smallest deposit that reaches the reference income', () => {
    const r = solveRequiredDeposit(DEFAULT_INPUTS, 302_154_580);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.monthlyMillion).toBeLessThanOrEqual(2);
    expect(income(r.monthlyMillion) >= 302_154_580n).toBe(true);
    expect(income(Math.round((r.monthlyMillion - 0.01) * 100) / 100) < 302_154_580n).toBe(true);
  });

  it('scales up for a bigger target', () => {
    const r = solveRequiredDeposit(DEFAULT_INPUTS, 1_000_000_000);
    expect(r.status === 'ok' && r.monthlyMillion > 6 && r.monthlyMillion < 7).toBe(true);
  });

  it('needs more when the target is in today\'s money', () => {
    const nominal = solveRequiredDeposit(DEFAULT_INPUTS, 100_000_000);
    const real = solveRequiredDeposit(DEFAULT_INPUTS, 100_000_000, { real: true, inflationPercent: 10 });
    expect(nominal.status === 'ok' && real.status === 'ok' && real.monthlyMillion > nominal.monthlyMillion).toBe(true);
  });

  it('reports impossible targets', () => {
    expect(solveRequiredDeposit({ ...DEFAULT_INPUTS, totalYears: 1, depositMonths: 1 }, 1e15).status).toBe('impossible');
  });
});

describe('goal: time to target', () => {
  it('returns the first month whose next-month income reaches the target', () => {
    const r = solveTimeToTarget(DEFAULT_INPUTS, 100_000_000);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    const { records } = simulate(DEFAULT_INPUTS);
    expect(records[r.month - 1].nextMonthlyProfit >= 100_000_000n).toBe(true);
    expect(records[r.month - 2].nextMonthlyProfit < 100_000_000n).toBe(true);
  });

  it('searches the full 30 years even when the horizon is shorter', () => {
    const r = solveTimeToTarget({ ...DEFAULT_INPUTS, totalYears: 5 }, 100_000_000);
    expect(r.status === 'ok' && r.month > 60).toBe(true);
  });

  it('reports when the target is not reached in 30 years', () => {
    expect(solveTimeToTarget(DEFAULT_INPUTS, 1e12).status).toBe('notReached');
  });
});

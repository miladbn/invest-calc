import { describe, expect, it } from 'vitest';
import { simulate } from './calculator';
import { DEFAULT_INPUTS } from './inputs';
import { computeMilestones } from './milestones';

describe('milestones', () => {
  const { records } = simulate(DEFAULT_INPUTS);
  const ms = computeMilestones(records, DEFAULT_INPUTS);
  const find = (key: string) => ms.find((m) => m.key === key);

  it('finds the first unit bought from profit (month 8 in the reference scenario)', () => {
    expect(find('first-unit')?.month).toBe(8);
    expect(records[7].unitsFromProfit).toBe(1n);
    expect(records.slice(0, 7).every((r) => r.unitsFromProfit === 0n)).toBe(true);
  });

  it('marks when monthly profit first reaches the monthly deposit', () => {
    const m = find('beats-deposit')!.month;
    expect(records[m - 1].monthlyProfit >= 2_000_000n).toBe(true);
    expect(records[m - 2].monthlyProfit < 2_000_000n).toBe(true);
  });

  it('marks when units double and when deposits end', () => {
    const m = find('doubled')!.month;
    expect(records[m - 1].totalUnits >= 120n).toBe(true);
    expect(records[m - 2].totalUnits < 120n).toBe(true);
    expect(find('deposits-end')?.month).toBe(30);
  });

  it('includes profit thresholds up to 100M but not 500M', () => {
    expect(find('profit-10000000')).toBeTruthy();
    expect(find('profit-100000000')).toBeTruthy();
    expect(find('profit-500000000')).toBeUndefined();
  });

  it('is sorted by month and includes the payout start when set', () => {
    const withPayout = computeMilestones(simulate({ ...DEFAULT_INPUTS, payoutFromMonth: 300 }).records, { ...DEFAULT_INPUTS, payoutFromMonth: 300 });
    expect(withPayout.find((m) => m.kind === 'payoutStart')?.month).toBe(300);
    expect(withPayout.map((m) => m.month)).toEqual([...withPayout.map((m) => m.month)].sort((a, b) => a - b));
  });
});

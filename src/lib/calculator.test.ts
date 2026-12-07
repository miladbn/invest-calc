import { describe, expect, it } from 'vitest';
import { applyGrowth, millionToToman, recurringMonths, simulate, yearlySeries, type InvestmentInputs } from './calculator';
import {
  DEFAULT_INPUTS,
  inputsToDraft,
  normalizeNumericText,
  parseNumber,
  advancedToDraft,
  DEFAULT_ADVANCED,
  sanitizeAdvanced,
  sanitizeExtraDeposits,
  sanitizeInputs,
  sanitizeRecurringDeposits,
  validateAdvanced,
  validateDraft,
  validateExtraDeposit,
  validateRecurring,
} from './inputs';

const base: InvestmentInputs = { ...DEFAULT_INPUTS };

describe('reference scenarios (month 360)', () => {
  it('scenario 1: 2M/month, 30 deposit months, 30 years', () => {
    const { summary, records } = simulate({ ...base, monthlyInvestmentMillion: 2 });
    expect(records).toHaveLength(360);
    expect(summary.totalUnits).toBe(18_130n);
    expect(summary.profitReserve).toBe(743_808n);
    expect(summary.finalMonthlyProfit).toBe(302_154_580n);
    expect(records[359].nextMonthlyProfit).toBe(302_154_580n);
  });

  it('scenario 2: 3M/month, 30 deposit months, 30 years', () => {
    const { summary } = simulate({ ...base, monthlyInvestmentMillion: 3 });
    expect(summary.totalUnits).toBe(27_297n);
    expect(summary.profitReserve).toBe(11_676n);
    expect(summary.finalMonthlyProfit).toBe(454_931_802n);
  });
});

describe('monthly calculation', () => {
  it('month 1: deposit units earn profit in the same month', () => {
    const r = simulate(base).records[0];
    expect(r.contribution).toBe(2_000_000n);
    expect(r.unitsFromContribution).toBe(2n);
    expect(r.activeUnits).toBe(2n);
    expect(r.monthlyProfit).toBe(33_332n);
    expect(r.unitsFromProfit).toBe(0n);
    expect(r.profitReserve).toBe(33_332n);
    expect(r.totalUnits).toBe(2n);
    expect(r.nextMonthlyProfit).toBe(33_332n);
  });

  it('activeUnits = previous totalUnits + units from this month deposit', () => {
    const { records } = simulate(base);
    for (let i = 1; i < records.length; i++) {
      expect(records[i].activeUnits).toBe(records[i - 1].totalUnits + records[i].unitsFromContribution);
      expect(records[i].monthlyProfit).toBe(records[i].activeUnits * 16_666n);
    }
  });

  it('year / month-of-year indexing', () => {
    const { records } = simulate(base);
    expect(records[0]).toMatchObject({ month: 1, year: 1, monthOfYear: 1 });
    expect(records[11]).toMatchObject({ month: 12, year: 1, monthOfYear: 12 });
    expect(records[12]).toMatchObject({ month: 13, year: 2, monthOfYear: 1 });
    expect(records[359]).toMatchObject({ month: 360, year: 30, monthOfYear: 12 });
  });
});

describe('buying units from profit', () => {
  it('buys a unit once the reserve reaches the unit price', () => {
    // 1 unit/month deposit; profit 500k/unit → month 1 reserve 500k, month 2 reserve 500k + 2×500k = 1.5M → buy 1
    const { records } = simulate({ ...base, monthlyInvestmentMillion: 1, profitPerUnit: 500_000, depositMonths: 2, totalYears: 1 });
    expect(records[0].unitsFromProfit).toBe(0n);
    expect(records[0].profitReserve).toBe(500_000n);
    expect(records[1].activeUnits).toBe(2n);
    expect(records[1].monthlyProfit).toBe(1_000_000n);
    expect(records[1].unitsFromProfit).toBe(1n);
    expect(records[1].profitReserve).toBe(500_000n);
    expect(records[1].totalUnits).toBe(3n);
  });

  it('a unit bought from profit does not earn in the month it is bought', () => {
    const { records } = simulate({ ...base, monthlyInvestmentMillion: 1, profitPerUnit: 500_000, depositMonths: 2, totalYears: 1 });
    // bought at end of month 2 → month 2 profit only counts 2 units, month 3 counts 3
    expect(records[1].monthlyProfit).toBe(2n * 500_000n);
    expect(records[2].activeUnits).toBe(3n);
    expect(records[2].monthlyProfit).toBe(3n * 500_000n);
  });

  it('can buy several units at once from profit', () => {
    const { records } = simulate({ ...base, monthlyInvestmentMillion: 10, profitPerUnit: 1_000_000, depositMonths: 1, totalYears: 1 });
    expect(records[0].unitsFromProfit).toBe(10n);
    expect(records[0].totalUnits).toBe(20n);
    expect(records[1].unitsFromProfit).toBe(20n);
  });
});

describe('profit reserve is preserved', () => {
  it('reserve below unit price carries over and is never lost', () => {
    const { records } = simulate(base);
    for (let i = 0; i < records.length; i++) {
      const prevReserve = i === 0 ? 0n : records[i - 1].profitReserve;
      const r = records[i];
      expect(prevReserve + r.monthlyProfit).toBe(r.unitsFromProfit * 1_000_000n + r.profitReserve);
      expect(r.profitReserve >= 0n && r.profitReserve < 1_000_000n).toBe(true);
    }
  });

  it('total profit produced equals profit spent on units plus final reserve', () => {
    const { summary } = simulate(base);
    expect(summary.totalProfitEarned).toBe(summary.unitsFromProfitTotal * 1_000_000n + summary.profitReserve);
  });
});

describe('contribution remainder is preserved', () => {
  it('fractional deposits carry over and combine with the next deposit', () => {
    // 1.5M per month: month 1 → 1 unit, 500k left; month 2 → 1.5M + 500k = 2 units, 0 left
    const { records } = simulate({ ...base, monthlyInvestmentMillion: 1.5, depositMonths: 3, totalYears: 1 });
    expect(records[0].unitsFromContribution).toBe(1n);
    expect(records[0].contributionRemainder).toBe(500_000n);
    expect(records[1].unitsFromContribution).toBe(2n);
    expect(records[1].contributionRemainder).toBe(0n);
    expect(records[2].unitsFromContribution).toBe(1n);
    expect(records[2].contributionRemainder).toBe(500_000n);
  });

  it('contribution remainder and profit reserve are independent accounts', () => {
    const { records } = simulate({ ...base, monthlyInvestmentMillion: 0.5, depositMonths: 1, totalYears: 1 });
    // 500k deposit never reaches a unit; it must not be mixed into the profit reserve
    expect(records[0].unitsFromContribution).toBe(0n);
    expect(records[0].contributionRemainder).toBe(500_000n);
    expect(records[0].monthlyProfit).toBe(0n);
    expect(records[0].profitReserve).toBe(0n);
    expect(records[11].contributionRemainder).toBe(500_000n);
    expect(records[11].totalUnits).toBe(0n);
  });

  it('total deposits equal units bought from deposits plus remainder', () => {
    const { summary } = simulate({ ...base, monthlyInvestmentMillion: 2.7 });
    expect(summary.totalContributed).toBe(summary.unitsFromContributionTotal * 1_000_000n + summary.contributionRemainder);
  });
});

describe('deposits stop after the configured month', () => {
  it('no deposits after depositMonths, but reinvestment continues', () => {
    const { records, summary } = simulate(base);
    expect(records[29].contribution).toBe(2_000_000n);
    expect(records[30].contribution).toBe(0n);
    expect(records.slice(30).every((r) => r.contribution === 0n && r.unitsFromContribution === 0n)).toBe(true);
    expect(summary.totalContributed).toBe(60_000_000n);
    expect(summary.unitsFromContributionTotal).toBe(60n);
    expect(records[359].totalUnits > records[30].totalUnits).toBe(true);
  });

  it('deposits run for the whole horizon when depositMonths = total months', () => {
    const { summary } = simulate({ ...base, depositMonths: 360 });
    expect(summary.totalContributed).toBe(720_000_000n);
  });
});

describe('extra one-time deposits', () => {
  const extra = (month: number, amountMillion: number, id = `e${month}`) => ({ id, month, amountMillion });

  it('an extra deposit in month 2 buys units that earn in the same month', () => {
    const plain = simulate(base).records;
    const { records } = simulate({ ...base, extraDeposits: [extra(2, 2)] });
    expect(records[1].regularContribution).toBe(2_000_000n);
    expect(records[1].extraContribution).toBe(2_000_000n);
    expect(records[1].contribution).toBe(4_000_000n);
    expect(records[1].unitsFromContribution).toBe(4n);
    expect(records[1].activeUnits).toBe(plain[1].activeUnits + 2n);
    expect(records[0]).toEqual({ ...plain[0] });
  });

  it('extras count toward total paid and give more units than without', () => {
    const { summary } = simulate({ ...base, extraDeposits: [extra(2, 2)] });
    expect(summary.totalContributed).toBe(62_000_000n);
    expect(summary.totalExtraContributed).toBe(2_000_000n);
    expect(summary.totalUnits > 18_130n).toBe(true);
  });

  it('several extras in the same month are summed', () => {
    const { records } = simulate({ ...base, extraDeposits: [extra(5, 1, 'a'), extra(5, 0.5, 'b')] });
    expect(records[4].extraContribution).toBe(1_500_000n);
  });

  it('works after regular deposits stop', () => {
    const { records } = simulate({ ...base, extraDeposits: [extra(100, 3)] });
    expect(records[99].regularContribution).toBe(0n);
    expect(records[99].contribution).toBe(3_000_000n);
    expect(records[99].unitsFromContribution).toBe(3n);
  });

  it('fractional extras combine with the deposit remainder', () => {
    const { records } = simulate({ ...base, extraDeposits: [extra(1, 0.4), extra(2, 0.6)] });
    expect(records[0].unitsFromContribution).toBe(2n);
    expect(records[0].contributionRemainder).toBe(400_000n);
    expect(records[1].unitsFromContribution).toBe(3n);
    expect(records[1].contributionRemainder).toBe(0n);
  });

  it('ignores extras outside the horizon', () => {
    const { summary } = simulate({ ...base, totalYears: 1, depositMonths: 12, extraDeposits: [extra(13, 5), extra(0, 5)] });
    expect(summary.totalExtraContributed).toBe(0n);
  });
});

describe('recurring deposits', () => {
  it('expands start/interval/end into months', () => {
    expect(recurringMonths({ id: 'r', amountMillion: 1, startMonth: 12, intervalMonths: 12 }, 48)).toEqual([12, 24, 36, 48]);
    expect(recurringMonths({ id: 'r', amountMillion: 1, startMonth: 3, intervalMonths: 6, endMonth: 20 }, 360)).toEqual([3, 9, 15]);
    expect(recurringMonths({ id: 'r', amountMillion: 1, startMonth: 400, intervalMonths: 1 }, 360)).toEqual([]);
  });

  it('adds a yearly bonus every 12 months', () => {
    const { records, summary } = simulate({
      ...base,
      recurringDeposits: [{ id: 'bonus', amountMillion: 10, startMonth: 12, intervalMonths: 12 }],
    });
    expect(records[11].extraContribution).toBe(10_000_000n);
    expect(records[12].extraContribution).toBe(0n);
    expect(records[23].extraContribution).toBe(10_000_000n);
    expect(summary.totalExtraContributed).toBe(300_000_000n);
    expect(summary.totalContributed).toBe(360_000_000n);
  });

  it('stacks with a one-time extra in the same month', () => {
    const { records } = simulate({
      ...base,
      extraDeposits: [{ id: 'x', month: 12, amountMillion: 1 }],
      recurringDeposits: [{ id: 'r', amountMillion: 2, startMonth: 12, intervalMonths: 12 }],
    });
    expect(records[11].extraContribution).toBe(3_000_000n);
  });
});

describe('yearly deposit increase', () => {
  it('applyGrowth rounds to whole toman', () => {
    expect(applyGrowth(2_000_000n, 20)).toBe(2_400_000n);
    expect(applyGrowth(1_000_000n, 0)).toBe(1_000_000n);
    expect(applyGrowth(1_000_001n, 50)).toBe(1_500_002n); // 1,500,001.5 → rounds up
    expect(applyGrowth(1_000_000n, -10)).toBe(900_000n);
    expect(yearlySeries(2_000_000n, 10, 3)).toEqual([2_000_000n, 2_200_000n, 2_420_000n]);
  });

  it('raises the regular deposit at the start of each year', () => {
    const { records, summary } = simulate({ ...base, depositMonths: 36, depositGrowthPercent: 20 });
    expect(records[11].regularContribution).toBe(2_000_000n);
    expect(records[12].regularContribution).toBe(2_400_000n);
    expect(records[24].regularContribution).toBe(2_880_000n);
    expect(summary.totalContributed).toBe(12n * (2_000_000n + 2_400_000n + 2_880_000n));
  });

  it('100% means the monthly deposit doubles every year (2 → 4 → 8 million)', () => {
    const { records, summary } = simulate({ ...base, depositMonths: 36, depositGrowthPercent: 100 });
    expect(records[0].regularContribution).toBe(2_000_000n);
    expect(records[12].regularContribution).toBe(4_000_000n);
    expect(records[24].regularContribution).toBe(8_000_000n);
    expect(records[36].regularContribution).toBe(0n); // deposits stop after month 36
    expect(summary.totalContributed).toBe(12n * (2_000_000n + 4_000_000n + 8_000_000n));
  });

  it('0% growth gives the reference result', () => {
    expect(simulate({ ...base, depositGrowthPercent: 0 }).summary.totalUnits).toBe(18_130n);
  });
});

describe('unit price and profit changes', () => {
  it('uses the new unit price from year 2 for purchases and valuation', () => {
    const { records, summary } = simulate({ ...base, depositMonths: 24, unitPriceGrowthPercent: 25 });
    expect(records[11].unitPrice).toBe(1_000_000n);
    expect(records[12].unitPrice).toBe(1_250_000n);
    // 2M + 0 remainder → 1 unit at 1.25M, 750k carried
    expect(records[12].unitsFromContribution).toBe(1n);
    expect(records[12].contributionRemainder).toBe(750_000n + records[11].contributionRemainder);
    expect(summary.unitsValue).toBe(summary.totalUnits * records[359].unitPrice);
  });

  it('uses the new profit per unit from year 2', () => {
    const { records } = simulate({ ...base, profitGrowthPercent: 10 });
    expect(records[11].profitPerUnit).toBe(16_666n);
    expect(records[12].profitPerUnit).toBe(18_333n); // 18,332.6 → 18,333
    expect(records[12].monthlyProfit).toBe(records[12].activeUnits * 18_333n);
    // next-month profit at the end of year 1 already uses year 2's rate
    expect(records[11].nextMonthlyProfit).toBe(records[11].totalUnits * 18_333n);
  });

  it('a falling price buys more units', () => {
    const up = simulate({ ...base, unitPriceGrowthPercent: 10 }).summary.totalUnits;
    const down = simulate({ ...base, unitPriceGrowthPercent: -10 }).summary.totalUnits;
    expect(down > 18_130n && up < 18_130n).toBe(true);
  });

  it('0% changes give the reference result', () => {
    const s = simulate({ ...base, unitPriceGrowthPercent: 0, profitGrowthPercent: 0 }).summary;
    expect([s.totalUnits, s.profitReserve, s.finalMonthlyProfit]).toEqual([18_130n, 743_808n, 302_154_580n]);
  });
});

describe('payout phase', () => {
  it('pays profit out from the chosen month instead of reinvesting', () => {
    const plain = simulate(base).records;
    const { records, summary } = simulate({ ...base, payoutFromMonth: 241 });
    expect(records[239]).toMatchObject({ payout: 0n });
    expect(records[240].payout).toBe(records[240].monthlyProfit);
    expect(records[240].activeUnits).toBe(plain[240].activeUnits);
    // units stop growing (reserve < price and no new profit), so later units stay flat
    expect(records[359].totalUnits).toBe(records[240].totalUnits);
    expect(summary.totalPaidOut).toBe(records.slice(240).reduce((a, r) => a + r.monthlyProfit, 0n));
    expect(records[359].cumulativeCashOut).toBe(summary.totalPaidOut);
  });

  it('0 means never', () => {
    expect(simulate({ ...base, payoutFromMonth: 0 }).summary.totalPaidOut).toBe(0n);
  });
});

describe('withdrawals', () => {
  const w = (month: number, amountMillion: number) => ({ id: `w${month}`, month, amountMillion });

  it('takes from the profit reserve first', () => {
    // month 1 reserve 33,332 → withdraw 0.02M = 20,000
    const { records } = simulate({ ...base, withdrawals: [w(1, 0.02)] });
    expect(records[0].withdrawal).toBe(20_000n);
    expect(records[0].profitReserve).toBe(13_332n);
    expect(records[0].unitsSold).toBe(0n);
    expect(records[0].totalUnits).toBe(2n);
  });

  it('then sells units and keeps the change as cash', () => {
    // month 1: 2 units, reserve 33,332 → withdraw 1.5M: 33,332 from reserve, then sell 2 units (2M), change 533,332
    const { records } = simulate({ ...base, withdrawals: [w(1, 1.5)] });
    const r = records[0];
    expect(r.withdrawal).toBe(1_500_000n);
    expect(r.unitsSold).toBe(2n);
    expect(r.totalUnits).toBe(0n);
    expect(r.profitReserve).toBe(2_000_000n - (1_500_000n - 33_332n));
    expect(r.withdrawalShortfall).toBe(0n);
    // sold units no longer earn next month
    expect(r.nextMonthlyProfit).toBe(0n);
  });

  it('caps at what the portfolio holds and reports the shortfall', () => {
    const { records, summary } = simulate({ ...base, withdrawals: [w(1, 10)] });
    expect(records[0].withdrawal).toBe(2_033_332n);
    expect(records[0].withdrawalShortfall).toBe(10_000_000n - 2_033_332n);
    expect(summary.totalWithdrawn).toBe(2_033_332n);
  });

  it('money is conserved: assets + cash out = deposits + profit', () => {
    const { summary } = simulate({ ...base, withdrawals: [w(100, 5), w(200, 50)], payoutFromMonth: 300 });
    expect(summary.totalAssets + summary.totalPaidOut + summary.totalWithdrawn).toBe(summary.totalContributed + summary.totalProfitEarned);
  });
});

describe('summary', () => {
  it('total assets = units value + both remainders', () => {
    const { summary } = simulate({ ...base, monthlyInvestmentMillion: 2.3 });
    expect(summary.unitsValue).toBe(summary.totalUnits * 1_000_000n);
    expect(summary.totalAssets).toBe(summary.unitsValue + summary.profitReserve + summary.contributionRemainder);
  });

  it('handles very large results exactly (BigInt)', () => {
    const { summary } = simulate({ ...base, monthlyInvestmentMillion: 100_000, depositMonths: 360, profitPerUnit: 100_000 });
    expect(summary.totalUnits > BigInt(Number.MAX_SAFE_INTEGER) / 1_000_000n).toBe(true);
    expect(summary.totalAssets).toBe(summary.unitsValue + summary.profitReserve + summary.contributionRemainder);
  });
});

describe('input handling', () => {
  it('millionToToman is exact for decimals', () => {
    expect(millionToToman(0.1)).toBe(100_000n);
    expect(millionToToman(2.5)).toBe(2_500_000n);
    expect(millionToToman(1.234567)).toBe(1_234_567n);
  });

  it('normalises Persian digits and separators', () => {
    expect(normalizeNumericText('۱۶٬۶۶۶')).toBe('16666');
    expect(normalizeNumericText('۲٫۵')).toBe('2.5');
    expect(parseNumber('1,000,000')).toBe(1_000_000);
    expect(parseNumber('abc')).toBeNaN();
  });

  it('accepts the defaults', () => {
    expect(validateDraft(inputsToDraft(DEFAULT_INPUTS)).inputs).toEqual(DEFAULT_INPUTS);
  });

  it('rejects negative, zero and out-of-range values', () => {
    const d = inputsToDraft(DEFAULT_INPUTS);
    expect(validateDraft({ ...d, monthlyInvestmentMillion: '-2' }).errors.monthlyInvestmentMillion).toBeTruthy();
    expect(validateDraft({ ...d, monthlyInvestmentMillion: '0' }).errors.monthlyInvestmentMillion).toBeTruthy();
    expect(validateDraft({ ...d, totalYears: '31' }).errors.totalYears).toBeTruthy();
    expect(validateDraft({ ...d, totalYears: '2.5' }).errors.totalYears).toBeTruthy();
    expect(validateDraft({ ...d, depositMonths: '0' }).errors.depositMonths).toBeTruthy();
    expect(validateDraft({ ...d, totalYears: '2', depositMonths: '30' }).errors.depositMonths).toBeTruthy();
    expect(validateDraft({ ...d, profitPerUnit: '0' }).errors.profitPerUnit).toBeTruthy();
    expect(validateDraft({ ...d, profitPerUnit: '2000000' }).errors.profitPerUnit).toBeTruthy();
    expect(validateDraft({ ...d, unitPrice: '' }).errors.unitPrice).toBeTruthy();
    expect(validateDraft({ ...d, unitPrice: '0' }).errors.unitPrice).toBeTruthy();
  });
});

describe('extra deposit validation and storage', () => {
  it('accepts a valid month and amount, including Persian digits', () => {
    expect(validateExtraDeposit('۲', '۲', 360).value).toEqual({ month: 2, amountMillion: 2 });
    expect(validateExtraDeposit('12', '0.5', 360).value).toEqual({ month: 12, amountMillion: 0.5 });
  });

  it('rejects bad months and amounts', () => {
    expect(validateExtraDeposit('0', '2', 360).errors.month).toBeTruthy();
    expect(validateExtraDeposit('361', '2', 360).errors.month).toBeTruthy();
    expect(validateExtraDeposit('2.5', '2', 360).errors.month).toBeTruthy();
    expect(validateExtraDeposit('', '2', 360).errors.month).toBeTruthy();
    expect(validateExtraDeposit('2', '-1', 360).errors.amount).toBeTruthy();
    expect(validateExtraDeposit('2', '0', 360).errors.amount).toBeTruthy();
    expect(validateExtraDeposit('2', 'abc', 360).errors.amount).toBeTruthy();
  });

  it('sanitises stored extras and drops broken entries', () => {
    const out = sanitizeExtraDeposits([
      { id: 'a', month: 2, amountMillion: 2 },
      { id: 'b', month: -1, amountMillion: 2 },
      { month: 5, amountMillion: 1 },
      'junk',
      null,
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ id: 'a', month: 2, amountMillion: 2 });
    expect(out[1].month).toBe(5);
    expect(out[1].id).toBeTruthy();
    expect(sanitizeExtraDeposits('nope')).toEqual([]);
  });

  it('sanitizeInputs keeps extra deposits when loading saved inputs', () => {
    const saved = JSON.parse(JSON.stringify({ ...DEFAULT_INPUTS, extraDeposits: [{ id: 'a', month: 2, amountMillion: 2 }] }));
    expect(sanitizeInputs(saved)?.extraDeposits).toEqual([{ id: 'a', month: 2, amountMillion: 2 }]);
    expect(sanitizeInputs(DEFAULT_INPUTS)?.extraDeposits).toBeUndefined();
  });
});

describe('advanced settings validation', () => {
  const d = advancedToDraft(DEFAULT_ADVANCED);
  it('defaults are valid and empty means 0', () => {
    expect(validateAdvanced(d, 360).value).toEqual(DEFAULT_ADVANCED);
    expect(validateAdvanced({ ...d, depositGrowthPercent: '' }, 360).value?.depositGrowthPercent).toBe(0);
  });
  it('accepts valid values incl. negative price change', () => {
    expect(validateAdvanced({ ...d, depositGrowthPercent: '۲۰', unitPriceGrowthPercent: '-10', payoutFromMonth: '241' }, 360).value).toEqual({
      depositGrowthPercent: 20,
      unitPriceGrowthPercent: -10,
      profitGrowthPercent: 0,
      payoutFromMonth: 241,
    });
  });
  it('rejects out-of-range values', () => {
    expect(validateAdvanced({ ...d, depositGrowthPercent: '-5' }, 360).errors.depositGrowthPercent).toBeTruthy();
    expect(validateAdvanced({ ...d, unitPriceGrowthPercent: '-60' }, 360).errors.unitPriceGrowthPercent).toBeTruthy();
    expect(validateAdvanced({ ...d, profitGrowthPercent: '1.234' }, 360).errors.profitGrowthPercent).toBeTruthy();
    expect(validateAdvanced({ ...d, payoutFromMonth: '400' }, 360).errors.payoutFromMonth).toBeTruthy();
  });
  it('sanitizeAdvanced keeps good fields and drops bad ones', () => {
    expect(sanitizeAdvanced({ depositGrowthPercent: 10, profitGrowthPercent: 'x', payoutFromMonth: 999 })).toEqual({
      ...DEFAULT_ADVANCED,
      depositGrowthPercent: 10,
    });
    expect(sanitizeAdvanced(null)).toEqual(DEFAULT_ADVANCED);
  });
});

describe('recurring deposit validation', () => {
  it('accepts a yearly bonus with and without an end month', () => {
    expect(validateRecurring('10', '12', '12', '', 360).value).toEqual({ amountMillion: 10, startMonth: 12, intervalMonths: 12 });
    expect(validateRecurring('1', '1', '3', '30', 360).value).toEqual({ amountMillion: 1, startMonth: 1, intervalMonths: 3, endMonth: 30 });
  });
  it('rejects bad values', () => {
    expect(validateRecurring('0', '1', '1', '', 360).errors.amount).toBeTruthy();
    expect(validateRecurring('1', '0', '1', '', 360).errors.start).toBeTruthy();
    expect(validateRecurring('1', '1', '0', '', 360).errors.interval).toBeTruthy();
    expect(validateRecurring('1', '10', '1', '5', 360).errors.end).toBeTruthy();
  });
  it('sanitises stored recurring deposits', () => {
    const out = sanitizeRecurringDeposits([{ id: 'a', amountMillion: 5, startMonth: 12, intervalMonths: 12 }, { amountMillion: 5 }]);
    expect(out).toEqual([{ id: 'a', amountMillion: 5, startMonth: 12, intervalMonths: 12 }]);
  });
});

describe('sanitizeInputs with all features', () => {
  it('round-trips every optional field and ignores unknown junk', () => {
    const full: InvestmentInputs = {
      ...DEFAULT_INPUTS,
      depositGrowthPercent: 10,
      unitPriceGrowthPercent: -5,
      profitGrowthPercent: 3,
      payoutFromMonth: 300,
      extraDeposits: [{ id: 'x', month: 2, amountMillion: 2 }],
      recurringDeposits: [{ id: 'r', amountMillion: 10, startMonth: 12, intervalMonths: 12 }],
      withdrawals: [{ id: 'w', month: 100, amountMillion: 5 }],
    };
    expect(sanitizeInputs(JSON.parse(JSON.stringify({ ...full, junk: 1 })))).toEqual(full);
  });
  it('old saved data without the new fields still loads', () => {
    expect(sanitizeInputs({ monthlyInvestmentMillion: 3, depositMonths: 30, totalYears: 30, profitPerUnit: 16666, unitPrice: 1000000 })).toEqual({
      ...DEFAULT_INPUTS,
      monthlyInvestmentMillion: 3,
    });
  });
});

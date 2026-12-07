/**
 * Core compound-investment engine.
 *
 * All money and unit values are BigInt so results are exact regardless of size
 * (no floating-point drift). UI code converts to Number only for charts.
 */

/** A one-time extra deposit made in a specific month, on top of the regular monthly deposit. */
export interface ExtraDeposit {
  id: string;
  /** 1-based month index across the whole horizon. */
  month: number;
  /** Amount in MILLION toman. */
  amountMillion: number;
}

/** A deposit repeated every `intervalMonths` from `startMonth` (inclusive) to `endMonth` (inclusive, optional). */
export interface RecurringDeposit {
  id: string;
  amountMillion: number;
  startMonth: number;
  intervalMonths: number;
  /** Last month it may occur in; omitted = until the end of the horizon. */
  endMonth?: number;
}

/** A one-time cash withdrawal at the end of a month. */
export interface Withdrawal {
  id: string;
  month: number;
  amountMillion: number;
}

export interface InvestmentInputs {
  /** Monthly deposit in MILLION toman (e.g. 2 → 2,000,000 toman). May have decimals. */
  monthlyInvestmentMillion: number;
  /** Number of months the user makes deposits (starting at month 1). */
  depositMonths: number;
  /** Total horizon in years (1..30). */
  totalYears: number;
  /** Monthly profit produced by one unit, in toman. */
  profitPerUnit: number;
  /** Price of one unit, in toman. */
  unitPrice: number;
  /** One-time extra deposits; entries outside the horizon are ignored. */
  extraDeposits?: ExtraDeposit[];
  /** Repeating extra deposits (e.g. a yearly bonus). */
  recurringDeposits?: RecurringDeposit[];
  /** Yearly increase of the regular monthly deposit, in percent (applied from year 2). Default 0. */
  depositGrowthPercent?: number;
  /** Yearly change of the unit price, in percent (applied from year 2; may be negative). Default 0. */
  unitPriceGrowthPercent?: number;
  /** Yearly change of the monthly profit per unit, in percent (applied from year 2; may be negative). Default 0. */
  profitGrowthPercent?: number;
  /** From this month on, each month's profit is paid out instead of reinvested. 0/omitted = never. */
  payoutFromMonth?: number;
  /** One-time cash withdrawals (taken from cash first, then by selling units). */
  withdrawals?: Withdrawal[];
}

export interface MonthRecord {
  /** 1-based month index across the whole horizon. */
  month: number;
  /** 1-based year index. */
  year: number;
  /** 1..12 within the year. */
  monthOfYear: number;
  /** Unit price in effect this month. */
  unitPrice: bigint;
  /** Monthly profit per unit in effect this month. */
  profitPerUnit: bigint;
  /** Total deposit made this month: regular + extra (toman). */
  contribution: bigint;
  /** Regular monthly deposit part of this month's deposit. */
  regularContribution: bigint;
  /** One-time and recurring extra deposit(s) made this month. */
  extraContribution: bigint;
  /** Units bought from deposit (+ carried deposit remainder). */
  unitsFromContribution: bigint;
  /** Units that produced profit this month. */
  activeUnits: bigint;
  /** Profit produced this month. */
  monthlyProfit: bigint;
  /** Units bought from accumulated profit at month end (start earning next month). */
  unitsFromProfit: bigint;
  /** Profit paid out to the investor this month (payout phase), instead of reinvested. */
  payout: bigint;
  /** Cash actually withdrawn at month end. */
  withdrawal: bigint;
  /** Part of the requested withdrawal that could not be covered (portfolio too small). */
  withdrawalShortfall: bigint;
  /** Units sold to cover the withdrawal. */
  unitsSold: bigint;
  /** Deposit money left over (< unitPrice), carried to next month. */
  contributionRemainder: bigint;
  /** Profit money left over (< unitPrice), carried to next month. */
  profitReserve: bigint;
  /** Units owned at month end. */
  totalUnits: bigint;
  /** Profit the owned units will produce next month. */
  nextMonthlyProfit: bigint;
  /** Running total of deposits paid out of pocket. */
  cumulativeContribution: bigint;
  /** Running total of profit produced. */
  cumulativeProfit: bigint;
  /** Running total of cash taken out (payouts + withdrawals). */
  cumulativeCashOut: bigint;
  /** totalUnits × this month's unitPrice. */
  unitsValue: bigint;
  /** unitsValue + contributionRemainder + profitReserve. */
  totalAssets: bigint;
}

export interface SimulationSummary {
  months: number;
  totalContributed: bigint;
  /** Part of totalContributed that came from one-time or recurring extra deposits. */
  totalExtraContributed: bigint;
  totalUnits: bigint;
  unitsFromContributionTotal: bigint;
  unitsFromProfitTotal: bigint;
  unitsValue: bigint;
  /** Monthly profit after the final month (what the portfolio earns per month from then on). */
  finalMonthlyProfit: bigint;
  profitReserve: bigint;
  contributionRemainder: bigint;
  totalProfitEarned: bigint;
  /** Profit paid out during the payout phase. */
  totalPaidOut: bigint;
  /** Cash withdrawn via one-time withdrawals. */
  totalWithdrawn: bigint;
  unitsSoldTotal: bigint;
  totalAssets: bigint;
}

export interface SimulationResult {
  records: MonthRecord[];
  summary: SimulationSummary;
}

const MILLION = 1_000_000;

/** Converts a "million toman" amount (possibly fractional) to an exact integer toman BigInt. */
export function millionToToman(million: number): bigint {
  return BigInt(Math.round(million * MILLION));
}

/** Sums withdrawals per month (toman), ignoring months outside 1..totalMonths. */
export function withdrawalsByMonth(list: Withdrawal[] | undefined, totalMonths: number): Map<number, bigint> {
  const map = new Map<number, bigint>();
  for (const w of list ?? []) {
    if (w.month < 1 || w.month > totalMonths) continue;
    map.set(w.month, (map.get(w.month) ?? 0n) + millionToToman(w.amountMillion));
  }
  return map;
}

/** Months (within 1..totalMonths) in which a recurring deposit occurs. */
export function recurringMonths(r: RecurringDeposit, totalMonths: number): number[] {
  const out: number[] = [];
  if (r.intervalMonths < 1) return out;
  const last = Math.min(r.endMonth ?? totalMonths, totalMonths);
  for (let m = Math.max(1, r.startMonth); m <= last; m += r.intervalMonths) out.push(m);
  return out;
}

/** Sums one-time and recurring extra deposits per month (toman), ignoring months outside 1..totalMonths. */
export function extraDepositsByMonth(
  extras: ExtraDeposit[] | undefined,
  totalMonths: number,
  recurring: RecurringDeposit[] = [],
): Map<number, bigint> {
  const map = new Map<number, bigint>();
  const add = (month: number, amount: bigint) => map.set(month, (map.get(month) ?? 0n) + amount);
  for (const e of extras ?? []) {
    if (e.month < 1 || e.month > totalMonths) continue;
    add(e.month, millionToToman(e.amountMillion));
  }
  for (const r of recurring) {
    const amount = millionToToman(r.amountMillion);
    for (const m of recurringMonths(r, totalMonths)) add(m, amount);
  }
  return map;
}

/** Applies a yearly percentage change to an integer amount, rounding half up to whole toman. */
export function applyGrowth(value: bigint, percent: number): bigint {
  if (!percent) return value;
  const bp = BigInt(Math.round(percent * 100)); // basis points
  return (value * (10_000n + bp) + 5_000n) / 10_000n;
}

/** Value for each year 1..years, compounding `percent` once per year starting at year 2. */
export function yearlySeries(base: bigint, percent: number, years: number): bigint[] {
  const out = [base];
  for (let y = 2; y <= years; y++) out.push(applyGrowth(out[out.length - 1], percent));
  return out;
}

/** Runs the month-by-month simulation exactly as specified. Assumes validated inputs. */
export function simulate(inputs: InvestmentInputs): SimulationResult {
  const totalMonths = inputs.totalYears * 12;
  // One extra year so "next month's profit" after the final month uses the following year's rate.
  const priceByYear = yearlySeries(BigInt(inputs.unitPrice), inputs.unitPriceGrowthPercent ?? 0, inputs.totalYears + 1);
  const profitByYear = yearlySeries(BigInt(inputs.profitPerUnit), inputs.profitGrowthPercent ?? 0, inputs.totalYears + 1);
  const profitForMonth = (m: number) => profitByYear[Math.ceil(m / 12) - 1];
  const depositByYear = yearlySeries(millionToToman(inputs.monthlyInvestmentMillion), inputs.depositGrowthPercent ?? 0, inputs.totalYears);
  const extras = extraDepositsByMonth(inputs.extraDeposits, totalMonths, inputs.recurringDeposits);
  const withdrawals = withdrawalsByMonth(inputs.withdrawals, totalMonths);
  const payoutFrom = inputs.payoutFromMonth && inputs.payoutFromMonth > 0 ? inputs.payoutFromMonth : Infinity;

  let totalUnits = 0n;
  let contributionRemainder = 0n;
  let profitReserve = 0n;
  let cumulativeContribution = 0n;
  let totalExtraContributed = 0n;
  let cumulativeProfit = 0n;
  let unitsFromContributionTotal = 0n;
  let unitsFromProfitTotal = 0n;
  let totalPaidOut = 0n;
  let totalWithdrawn = 0n;
  let unitsSoldTotal = 0n;

  const records: MonthRecord[] = [];

  for (let month = 1; month <= totalMonths; month++) {
    const year = Math.ceil(month / 12);
    const unitPrice = priceByYear[year - 1];
    const profitPerUnit = profitByYear[year - 1];

    // Step 1: deposit (regular deposit while within depositMonths, plus any extra)
    const regularContribution = month <= inputs.depositMonths ? depositByYear[year - 1] : 0n;
    const extraContribution = extras.get(month) ?? 0n;
    const contribution = regularContribution + extraContribution;
    cumulativeContribution += contribution;
    totalExtraContributed += extraContribution;

    // Step 2: buy units from deposit (deposit remainder kept separately)
    const contributionTotal = contribution + contributionRemainder;
    const unitsFromContribution = contributionTotal / unitPrice; // BigInt division floors for non-negatives
    contributionRemainder = contributionTotal - unitsFromContribution * unitPrice;

    // Step 3: units active for this month's profit
    const activeUnits = totalUnits + unitsFromContribution;

    // Step 4: this month's profit
    const monthlyProfit = activeUnits * profitPerUnit;
    cumulativeProfit += monthlyProfit;

    // Step 5: add to profit reserve — or, in the payout phase, pay it out
    const payout = month >= payoutFrom ? monthlyProfit : 0n;
    const totalProfit = profitReserve + monthlyProfit - payout;

    // Step 6: buy units from profit (they earn starting next month)
    const unitsFromProfit = totalProfit / unitPrice;
    profitReserve = totalProfit - unitsFromProfit * unitPrice;

    // Step 7: total units at month end
    totalUnits = activeUnits + unitsFromProfit;

    // Step 7b: withdrawal — from profit reserve, then deposit remainder, then by selling units.
    // Change from a unit sale stays in the profit reserve.
    const requested = withdrawals.get(month) ?? 0n;
    let need = requested;
    let unitsSold = 0n;
    if (need > 0n) {
      const fromReserve = need < profitReserve ? need : profitReserve;
      profitReserve -= fromReserve;
      need -= fromReserve;
      const fromRemainder = need < contributionRemainder ? need : contributionRemainder;
      contributionRemainder -= fromRemainder;
      need -= fromRemainder;
      if (need > 0n && totalUnits > 0n) {
        const wanted = (need + unitPrice - 1n) / unitPrice;
        unitsSold = wanted < totalUnits ? wanted : totalUnits;
        const proceeds = unitsSold * unitPrice;
        const take = need < proceeds ? need : proceeds;
        profitReserve += proceeds - take;
        totalUnits -= unitsSold;
        need -= take;
      }
    }
    const withdrawal = requested - need;
    totalPaidOut += payout;
    totalWithdrawn += withdrawal;
    unitsSoldTotal += unitsSold;

    // Step 8: next month's profit (at next month's rate)
    const nextMonthlyProfit = totalUnits * profitForMonth(month + 1);

    unitsFromContributionTotal += unitsFromContribution;
    unitsFromProfitTotal += unitsFromProfit;

    const unitsValue = totalUnits * unitPrice;
    records.push({
      month,
      year,
      monthOfYear: ((month - 1) % 12) + 1,
      unitPrice,
      profitPerUnit,
      contribution,
      regularContribution,
      extraContribution,
      unitsFromContribution,
      activeUnits,
      monthlyProfit,
      unitsFromProfit,
      payout,
      withdrawal,
      withdrawalShortfall: need,
      unitsSold,
      contributionRemainder,
      profitReserve,
      totalUnits,
      nextMonthlyProfit,
      cumulativeContribution,
      cumulativeProfit,
      cumulativeCashOut: totalPaidOut + totalWithdrawn,
      unitsValue,
      totalAssets: unitsValue + contributionRemainder + profitReserve,
    });
  }

  const unitsValue = totalUnits * priceByYear[inputs.totalYears - 1];
  return {
    records,
    summary: {
      months: totalMonths,
      totalContributed: cumulativeContribution,
      totalExtraContributed,
      totalUnits,
      unitsFromContributionTotal,
      unitsFromProfitTotal,
      unitsValue,
      finalMonthlyProfit: totalUnits * profitForMonth(totalMonths + 1),
      profitReserve,
      contributionRemainder,
      totalProfitEarned: cumulativeProfit,
      totalPaidOut,
      totalWithdrawn,
      unitsSoldTotal,
      totalAssets: unitsValue + contributionRemainder + profitReserve,
    },
  };
}

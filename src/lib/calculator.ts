/**
 * Core compound-investment engine.
 *
 * All money and unit values are BigInt so results are exact regardless of size
 * (no floating-point drift). UI code converts to Number only for charts.
 */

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
}

export interface MonthRecord {
  /** 1-based month index across the whole horizon. */
  month: number;
  /** 1-based year index. */
  year: number;
  /** 1..12 within the year. */
  monthOfYear: number;
  /** Deposit made this month (toman). */
  contribution: bigint;
  /** Units bought from deposit (+ carried deposit remainder). */
  unitsFromContribution: bigint;
  /** Units that produced profit this month. */
  activeUnits: bigint;
  /** Profit produced this month. */
  monthlyProfit: bigint;
  /** Units bought from accumulated profit at month end (start earning next month). */
  unitsFromProfit: bigint;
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
  /** totalUnits × unitPrice. */
  unitsValue: bigint;
  /** unitsValue + contributionRemainder + profitReserve. */
  totalAssets: bigint;
}

export interface SimulationSummary {
  months: number;
  totalContributed: bigint;
  totalUnits: bigint;
  unitsFromContributionTotal: bigint;
  unitsFromProfitTotal: bigint;
  unitsValue: bigint;
  /** Monthly profit after the final month (what the portfolio earns per month from then on). */
  finalMonthlyProfit: bigint;
  profitReserve: bigint;
  contributionRemainder: bigint;
  totalProfitEarned: bigint;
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

/** Runs the month-by-month simulation exactly as specified. Assumes validated inputs. */
export function simulate(inputs: InvestmentInputs): SimulationResult {
  const unitPrice = BigInt(inputs.unitPrice);
  const profitPerUnit = BigInt(inputs.profitPerUnit);
  const monthlyDeposit = millionToToman(inputs.monthlyInvestmentMillion);
  const totalMonths = inputs.totalYears * 12;

  let totalUnits = 0n;
  let contributionRemainder = 0n;
  let profitReserve = 0n;
  let cumulativeContribution = 0n;
  let cumulativeProfit = 0n;
  let unitsFromContributionTotal = 0n;
  let unitsFromProfitTotal = 0n;

  const records: MonthRecord[] = [];

  for (let month = 1; month <= totalMonths; month++) {
    // Step 1: deposit
    const contribution = month <= inputs.depositMonths ? monthlyDeposit : 0n;
    cumulativeContribution += contribution;

    // Step 2: buy units from deposit (deposit remainder kept separately)
    const contributionTotal = contribution + contributionRemainder;
    const unitsFromContribution = contributionTotal / unitPrice; // BigInt division floors for non-negatives
    contributionRemainder = contributionTotal - unitsFromContribution * unitPrice;

    // Step 3: units active for this month's profit
    const activeUnits = totalUnits + unitsFromContribution;

    // Step 4: this month's profit
    const monthlyProfit = activeUnits * profitPerUnit;
    cumulativeProfit += monthlyProfit;

    // Step 5: add to profit reserve
    const totalProfit = profitReserve + monthlyProfit;

    // Step 6: buy units from profit (they earn starting next month)
    const unitsFromProfit = totalProfit / unitPrice;
    profitReserve = totalProfit - unitsFromProfit * unitPrice;

    // Step 7: total units at month end
    totalUnits = activeUnits + unitsFromProfit;

    // Step 8: next month's profit
    const nextMonthlyProfit = totalUnits * profitPerUnit;

    unitsFromContributionTotal += unitsFromContribution;
    unitsFromProfitTotal += unitsFromProfit;

    const unitsValue = totalUnits * unitPrice;
    records.push({
      month,
      year: Math.ceil(month / 12),
      monthOfYear: ((month - 1) % 12) + 1,
      contribution,
      unitsFromContribution,
      activeUnits,
      monthlyProfit,
      unitsFromProfit,
      contributionRemainder,
      profitReserve,
      totalUnits,
      nextMonthlyProfit,
      cumulativeContribution,
      cumulativeProfit,
      unitsValue,
      totalAssets: unitsValue + contributionRemainder + profitReserve,
    });
  }

  const unitsValue = totalUnits * unitPrice;
  return {
    records,
    summary: {
      months: totalMonths,
      totalContributed: cumulativeContribution,
      totalUnits,
      unitsFromContributionTotal,
      unitsFromProfitTotal,
      unitsValue,
      finalMonthlyProfit: totalUnits * profitPerUnit,
      profitReserve,
      contributionRemainder,
      totalProfitEarned: cumulativeProfit,
      totalAssets: unitsValue + contributionRemainder + profitReserve,
    },
  };
}

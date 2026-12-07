/**
 * Inflation adjustment ("today's money"). Display-only: the simulation itself stays exact in nominal toman.
 * A value at the end of simulation month m is divided by (1 + rate)^(m / 12).
 */

export function deflator(month: number, annualPercent: number): number {
  if (!annualPercent) return 1;
  return 1 / Math.pow(1 + annualPercent / 100, month / 12);
}

/** Nominal amount at month `month` expressed in today's money (approximate, Number). */
export function toReal(value: bigint | number, month: number, annualPercent: number): number {
  return Number(value) * deflator(month, annualPercent);
}

/** Nominal amount needed at month `month` to equal `realValue` of today's money. */
export function toNominal(realValue: number, month: number, annualPercent: number): number {
  return realValue / deflator(month, annualPercent);
}

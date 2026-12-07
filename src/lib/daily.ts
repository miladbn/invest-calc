/**
 * Splits a month's amount into whole-toman daily amounts that add up exactly:
 * every day gets the same base amount and the first (total mod days) days get one toman more.
 */
export function splitEvenly(total: bigint, days: number): bigint[] {
  if (days <= 0) return [];
  const n = BigInt(days);
  const base = total / n;
  const rem = Number(total % n);
  return Array.from({ length: days }, (_, i) => base + (i < rem ? 1n : 0n));
}

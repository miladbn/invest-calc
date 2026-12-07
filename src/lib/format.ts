const intFormatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

/** Full number with Persian digits and thousands separators, e.g. ۳۰۲٬۱۵۴٬۵۸۰ */
export function formatNumber(value: bigint | number): string {
  return intFormatter.format(value);
}

/** Number with up to 6 decimals, for amounts typed in million toman or percentages (e.g. ۲٫۵). */
export function formatDecimal(value: number): string {
  return value.toLocaleString('fa-IR', { maximumFractionDigits: 6 });
}

export function formatToman(value: bigint | number): string {
  return `${formatNumber(value)} تومان`;
}

const SCALES: { value: number; label: string }[] = [
  { value: 1e12, label: 'هزار میلیارد' },
  { value: 1e9, label: 'میلیارد' },
  { value: 1e6, label: 'میلیون' },
  { value: 1e3, label: 'هزار' },
];

/** Human-readable large amount, e.g. 302154580 → "۳۰۲ میلیون" */
export function formatCompact(value: bigint | number): string {
  const n = Number(value);
  const abs = Math.abs(n);
  for (const s of SCALES) {
    if (abs >= s.value) {
      const scaled = n / s.value;
      const a = Math.abs(scaled);
      const digits = a < 10 ? 2 : a < 100 ? 1 : 0;
      const text = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }).format(scaled);
      return `${text} ${s.label}`;
    }
  }
  return formatNumber(n);
}

export function formatCompactToman(value: bigint | number): string {
  return `${formatCompact(value)} تومان`;
}

/** Short axis label: ۳۰۰م / ۱٫۵ب / ۲ همت */
export function formatAxis(value: number): string {
  const abs = Math.abs(value);
  const f = (v: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(v);
  if (abs >= 1e12) return `${f(value / 1e12)} همت`;
  if (abs >= 1e9) return `${f(value / 1e9)} میلیارد`;
  if (abs >= 1e6) return `${f(value / 1e6)} م`;
  if (abs >= 1e3) return `${f(value / 1e3)} هزار`;
  return f(value);
}

export function formatDuration(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y) parts.push(`${formatNumber(y)} سال`);
  if (m) parts.push(`${formatNumber(m)} ماه`);
  return parts.join(' و ') || '۰ ماه';
}

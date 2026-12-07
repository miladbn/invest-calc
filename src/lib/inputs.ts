import type { ExtraDeposit, InvestmentInputs } from './calculator';

export const DEFAULT_INPUTS: InvestmentInputs = {
  monthlyInvestmentMillion: 2,
  depositMonths: 30,
  totalYears: 30,
  profitPerUnit: 16_666,
  unitPrice: 1_000_000,
};

export const LIMITS = {
  monthlyInvestmentMillion: { min: 0.001, max: 100_000 },
  totalYears: { min: 1, max: 30 },
  unitPrice: { min: 1_000, max: 1_000_000_000_000 },
} as const;

/** The five numeric settings typed into the settings form. */
export type NumericInputKey = 'monthlyInvestmentMillion' | 'depositMonths' | 'totalYears' | 'profitPerUnit' | 'unitPrice';

/** Raw text values as typed in the form (may contain Persian digits and separators). */
export type InputDraft = Record<NumericInputKey, string>;

export type InputErrors = Partial<Record<NumericInputKey, string>>;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Converts Persian/Arabic digits to Latin, drops thousand separators, normalises the decimal mark. */
export function normalizeNumericText(text: string): string {
  let out = '';
  for (const ch of text.trim()) {
    const p = PERSIAN_DIGITS.indexOf(ch);
    const a = ARABIC_DIGITS.indexOf(ch);
    if (p >= 0) out += String(p);
    else if (a >= 0) out += String(a);
    else if (ch === '٫' || ch === '/') out += '.';
    else if (ch === ',' || ch === '٬' || ch === '،' || ch === ' ' || ch === '‌') continue;
    else out += ch;
  }
  return out;
}

/** Parses a user-typed number; returns NaN when not a plain decimal number. */
export function parseNumber(text: string): number {
  const s = normalizeNumericText(text);
  if (!/^-?\d+(\.\d+)?$/.test(s)) return Number.NaN;
  return Number(s);
}

export function inputsToDraft(inputs: InvestmentInputs): InputDraft {
  return {
    monthlyInvestmentMillion: String(inputs.monthlyInvestmentMillion),
    depositMonths: String(inputs.depositMonths),
    totalYears: String(inputs.totalYears),
    profitPerUnit: String(inputs.profitPerUnit),
    unitPrice: String(inputs.unitPrice),
  };
}

const fa = (n: number) => n.toLocaleString('fa-IR');

/** Validates the draft; returns parsed inputs when every field is valid. */
export function validateDraft(draft: InputDraft): { inputs: InvestmentInputs | null; errors: InputErrors } {
  const errors: InputErrors = {};
  const v = {
    monthlyInvestmentMillion: parseNumber(draft.monthlyInvestmentMillion),
    depositMonths: parseNumber(draft.depositMonths),
    totalYears: parseNumber(draft.totalYears),
    profitPerUnit: parseNumber(draft.profitPerUnit),
    unitPrice: parseNumber(draft.unitPrice),
  };

  const need = (key: NumericInputKey) => {
    if (draft[key].trim() === '') {
      errors[key] = 'این فیلد الزامی است';
      return false;
    }
    if (Number.isNaN(v[key])) {
      errors[key] = 'یک عدد معتبر وارد کنید';
      return false;
    }
    if (v[key] < 0) {
      errors[key] = 'عدد منفی مجاز نیست';
      return false;
    }
    return true;
  };
  const integer = (key: NumericInputKey) => {
    if (!Number.isInteger(v[key])) {
      errors[key] = 'باید عدد صحیح باشد';
      return false;
    }
    return true;
  };

  if (need('monthlyInvestmentMillion')) {
    const { min, max } = LIMITS.monthlyInvestmentMillion;
    const toman = v.monthlyInvestmentMillion * 1_000_000;
    if (v.monthlyInvestmentMillion < min) errors.monthlyInvestmentMillion = 'مبلغ باید بیشتر از صفر باشد';
    else if (v.monthlyInvestmentMillion > max) errors.monthlyInvestmentMillion = `حداکثر ${fa(max)} میلیون تومان`;
    else if (Math.abs(toman - Math.round(toman)) > 1e-6)
      errors.monthlyInvestmentMillion = 'حداکثر ۶ رقم اعشار (دقت یک تومان)';
  }

  if (need('totalYears') && integer('totalYears')) {
    const { min, max } = LIMITS.totalYears;
    if (v.totalYears < min || v.totalYears > max)
      errors.totalYears = `مدت باید بین ${fa(min)} تا ${fa(max)} سال باشد`;
  }

  if (need('depositMonths') && integer('depositMonths')) {
    if (v.depositMonths < 1) errors.depositMonths = 'حداقل ۱ ماه';
    else if (!errors.totalYears && v.depositMonths > v.totalYears * 12)
      errors.depositMonths = `نمی‌تواند از مدت کل (${fa(v.totalYears * 12)} ماه) بیشتر باشد`;
  }

  if (need('unitPrice') && integer('unitPrice')) {
    const { min, max } = LIMITS.unitPrice;
    if (v.unitPrice < min) errors.unitPrice = `حداقل ${fa(min)} تومان`;
    else if (v.unitPrice > max) errors.unitPrice = `حداکثر ${fa(max)} تومان`;
  }

  if (need('profitPerUnit') && integer('profitPerUnit')) {
    if (v.profitPerUnit < 1) errors.profitPerUnit = 'سود باید بیشتر از صفر باشد';
    else if (!errors.unitPrice && v.profitPerUnit > v.unitPrice)
      errors.profitPerUnit = 'سود ماهانه نمی‌تواند از قیمت واحد بیشتر باشد';
  }

  if (Object.keys(errors).length > 0) return { inputs: null, errors };
  return { inputs: v, errors };
}

export const MAX_EXTRA_DEPOSITS = 360;

/** Validates a month + amount (million toman) typed into the extra-deposit form. */
export function validateExtraDeposit(
  monthText: string,
  amountText: string,
  totalMonths: number,
): { value: Omit<ExtraDeposit, 'id'> | null; errors: { month?: string; amount?: string } } {
  const errors: { month?: string; amount?: string } = {};
  const month = parseNumber(monthText);
  const amount = parseNumber(amountText);

  if (monthText.trim() === '') errors.month = 'ماه را وارد کنید';
  else if (!Number.isInteger(month)) errors.month = 'شماره ماه باید عدد صحیح باشد';
  else if (month < 1 || month > totalMonths) errors.month = `ماه باید بین ۱ تا ${fa(totalMonths)} باشد`;

  const { min, max } = LIMITS.monthlyInvestmentMillion;
  if (amountText.trim() === '') errors.amount = 'مبلغ را وارد کنید';
  else if (Number.isNaN(amount)) errors.amount = 'یک عدد معتبر وارد کنید';
  else if (amount < min) errors.amount = 'مبلغ باید بیشتر از صفر باشد';
  else if (amount > max) errors.amount = `حداکثر ${fa(max)} میلیون تومان`;
  else if (Math.abs(amount * 1_000_000 - Math.round(amount * 1_000_000)) > 1e-6) errors.amount = 'حداکثر ۶ رقم اعشار';

  if (errors.month || errors.amount) return { value: null, errors };
  return { value: { month, amountMillion: amount }, errors };
}

/** Keeps only well-formed extra deposits (from storage or imports). */
export function sanitizeExtraDeposits(raw: unknown): ExtraDeposit[] {
  if (!Array.isArray(raw)) return [];
  const out: ExtraDeposit[] = [];
  for (const item of raw.slice(0, MAX_EXTRA_DEPOSITS)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const { value } = validateExtraDeposit(String(r.month ?? ''), String(r.amountMillion ?? ''), LIMITS.totalYears.max * 12);
    if (!value) continue;
    out.push({ id: typeof r.id === 'string' && r.id ? r.id : `x-${out.length}-${value.month}`, ...value });
  }
  return out;
}

/** Sanitises inputs loaded from storage; returns null if they are not valid. */
export function sanitizeInputs(raw: unknown): InvestmentInputs | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const keys: NumericInputKey[] = [
    'monthlyInvestmentMillion',
    'depositMonths',
    'totalYears',
    'profitPerUnit',
    'unitPrice',
  ];
  const draft = {} as InputDraft;
  for (const k of keys) {
    if (typeof r[k] !== 'number' && typeof r[k] !== 'string') return null;
    draft[k] = String(r[k]);
  }
  const inputs = validateDraft(draft).inputs;
  if (!inputs) return null;
  const extraDeposits = sanitizeExtraDeposits(r.extraDeposits);
  return extraDeposits.length ? { ...inputs, extraDeposits } : inputs;
}

import type { ExtraDeposit, InvestmentInputs, RecurringDeposit, Withdrawal } from './calculator';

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

// ---------- Advanced settings (yearly changes, payout phase) ----------

export type AdvancedKey = 'depositGrowthPercent' | 'unitPriceGrowthPercent' | 'profitGrowthPercent' | 'payoutFromMonth';
export type AdvancedSettings = Record<AdvancedKey, number>;
export type AdvancedDraft = Record<AdvancedKey, string>;

export const DEFAULT_ADVANCED: AdvancedSettings = {
  depositGrowthPercent: 0,
  unitPriceGrowthPercent: 0,
  profitGrowthPercent: 0,
  payoutFromMonth: 0,
};

export const PERCENT_LIMITS: Record<Exclude<AdvancedKey, 'payoutFromMonth'>, { min: number; max: number }> = {
  depositGrowthPercent: { min: 0, max: 100 },
  unitPriceGrowthPercent: { min: -50, max: 100 },
  profitGrowthPercent: { min: -50, max: 100 },
};

export function advancedToDraft(a: AdvancedSettings): AdvancedDraft {
  return {
    depositGrowthPercent: String(a.depositGrowthPercent),
    unitPriceGrowthPercent: String(a.unitPriceGrowthPercent),
    profitGrowthPercent: String(a.profitGrowthPercent),
    payoutFromMonth: String(a.payoutFromMonth),
  };
}

/** Empty fields count as 0. payoutFromMonth 0 means "never". */
export function validateAdvanced(draft: AdvancedDraft, totalMonths: number): { value: AdvancedSettings | null; errors: Partial<Record<AdvancedKey, string>> } {
  const errors: Partial<Record<AdvancedKey, string>> = {};
  const value = { ...DEFAULT_ADVANCED };
  for (const key of Object.keys(PERCENT_LIMITS) as (keyof typeof PERCENT_LIMITS)[]) {
    const text = draft[key].trim();
    if (text === '') continue;
    const n = parseNumber(text);
    const { min, max } = PERCENT_LIMITS[key];
    if (Number.isNaN(n)) errors[key] = 'یک عدد معتبر وارد کنید';
    else if (n < min || n > max) errors[key] = `بین ${fa(min)} تا ${fa(max)} درصد`;
    else if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-9) errors[key] = 'حداکثر ۲ رقم اعشار';
    else value[key] = n;
  }
  const pt = draft.payoutFromMonth.trim();
  if (pt !== '') {
    const n = parseNumber(pt);
    if (!Number.isInteger(n)) errors.payoutFromMonth = 'شماره ماه باید عدد صحیح باشد';
    else if (n < 0 || n > totalMonths) errors.payoutFromMonth = `بین ۰ (هرگز) تا ${fa(totalMonths)}`;
    else value.payoutFromMonth = n;
  }
  return Object.keys(errors).length ? { value: null, errors } : { value, errors };
}

/** Pulls valid advanced settings out of stored data, falling back to defaults per field. */
export function sanitizeAdvanced(raw: unknown): AdvancedSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_ADVANCED };
  for (const key of Object.keys(DEFAULT_ADVANCED) as AdvancedKey[]) {
    const draft = advancedToDraft(DEFAULT_ADVANCED);
    draft[key] = r[key] === undefined ? '' : String(r[key]);
    const v = validateAdvanced(draft, LIMITS.totalYears.max * 12).value;
    if (v) out[key] = v[key];
  }
  return out;
}

// ---------- Recurring deposits and withdrawals ----------

export function validateRecurring(
  amountText: string,
  startText: string,
  intervalText: string,
  endText: string,
  totalMonths: number,
): { value: Omit<RecurringDeposit, 'id'> | null; errors: { amount?: string; start?: string; interval?: string; end?: string } } {
  const base = validateExtraDeposit(startText, amountText, totalMonths);
  const errors: { amount?: string; start?: string; interval?: string; end?: string } = {
    amount: base.errors.amount,
    start: base.errors.month,
  };
  const interval = parseNumber(intervalText);
  if (intervalText.trim() === '') errors.interval = 'فاصله را وارد کنید';
  else if (!Number.isInteger(interval) || interval < 1 || interval > 120) errors.interval = 'عدد صحیح بین ۱ تا ۱۲۰ ماه';
  let end: number | undefined;
  if (endText.trim() !== '') {
    end = parseNumber(endText);
    if (!Number.isInteger(end)) errors.end = 'شماره ماه باید عدد صحیح باشد';
    else if (base.value && end < base.value.month) errors.end = 'نباید قبل از ماه شروع باشد';
    else if (end > LIMITS.totalYears.max * 12) errors.end = `حداکثر ${fa(LIMITS.totalYears.max * 12)}`;
  }
  for (const k of Object.keys(errors) as (keyof typeof errors)[]) if (!errors[k]) delete errors[k];
  if (Object.keys(errors).length || !base.value) return { value: null, errors };
  return {
    value: {
      amountMillion: base.value.amountMillion,
      startMonth: base.value.month,
      intervalMonths: interval,
      ...(end !== undefined ? { endMonth: end } : {}),
    },
    errors,
  };
}

export function sanitizeRecurringDeposits(raw: unknown): RecurringDeposit[] {
  if (!Array.isArray(raw)) return [];
  const out: RecurringDeposit[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const { value } = validateRecurring(
      String(r.amountMillion ?? ''),
      String(r.startMonth ?? ''),
      String(r.intervalMonths ?? ''),
      r.endMonth === undefined || r.endMonth === null ? '' : String(r.endMonth),
      LIMITS.totalYears.max * 12,
    );
    if (value) out.push({ id: typeof r.id === 'string' && r.id ? r.id : `r-${out.length}`, ...value });
  }
  return out;
}

/** Withdrawals have the same shape and rules as one-time extra deposits. */
export const validateWithdrawal = validateExtraDeposit;
export const sanitizeWithdrawals = (raw: unknown): Withdrawal[] => sanitizeExtraDeposits(raw);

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
  const inputs: InvestmentInputs | null = validateDraft(draft).inputs;
  if (!inputs) return null;
  const advanced = sanitizeAdvanced(r);
  for (const key of Object.keys(advanced) as AdvancedKey[]) if (advanced[key]) inputs[key] = advanced[key];
  const extraDeposits = sanitizeExtraDeposits(r.extraDeposits);
  const recurringDeposits = sanitizeRecurringDeposits(r.recurringDeposits);
  const withdrawals = sanitizeWithdrawals(r.withdrawals);
  if (extraDeposits.length) inputs.extraDeposits = extraDeposits;
  if (recurringDeposits.length) inputs.recurringDeposits = recurringDeposits;
  if (withdrawals.length) inputs.withdrawals = withdrawals;
  return inputs;
}

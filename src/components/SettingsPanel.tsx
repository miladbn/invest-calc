import { useId, type ReactNode } from 'react';
import type { InvestmentInputs } from '../lib/calculator';
import { millionToToman } from '../lib/calculator';
import { LIMITS, parseNumber, type InputDraft, type InputErrors, type NumericInputKey } from '../lib/inputs';
import { formatCompactToman, formatDuration, formatNumber, formatToman } from '../lib/format';
import { IconReset, IconSave } from './Icons';

interface Props {
  draft: InputDraft;
  errors: InputErrors;
  inputs: InvestmentInputs;
  onChange: (key: NumericInputKey, value: string) => void;
  onReset: () => void;
  onSave: () => void;
}

const QUICK_AMOUNTS = [1, 2, 3, 5, 10];

export function SettingsPanel({ draft, errors, inputs, onChange, onReset, onSave }: Props) {
  const hasErrors = Object.keys(errors).length > 0;
  const rate = (inputs.profitPerUnit / inputs.unitPrice) * 100;
  const depositTotal = millionToToman(inputs.monthlyInvestmentMillion) * BigInt(inputs.depositMonths);
  const years = parseNumber(draft.totalYears);
  const sliderYears = Number.isFinite(years) ? Math.min(30, Math.max(1, Math.round(years))) : inputs.totalYears;
  const months = parseNumber(draft.depositMonths);
  const maxDepositMonths = sliderYears * 12;

  return (
    <section
      aria-labelledby="settings-title"
      className="no-print rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="settings-title" className="text-lg font-bold text-slate-900">
            تنظیمات سرمایه‌گذاری
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">با تغییر هر مقدار، همه محاسبات فوراً به‌روز می‌شوند.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSave}
            disabled={hasErrors}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IconSave className="text-base" />
            ذخیره سناریو
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <IconReset className="text-base" />
            بازنشانی
          </button>
        </div>
      </div>

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
        <Field
          label="مبلغ سرمایه‌گذاری ماهانه"
          suffix="میلیون تومان"
          value={draft.monthlyInvestmentMillion}
          error={errors.monthlyInvestmentMillion}
          onChange={(v) => onChange('monthlyInvestmentMillion', v)}
          inputMode="decimal"
          hint={!errors.monthlyInvestmentMillion && `${formatToman(millionToToman(inputs.monthlyInvestmentMillion))} در ماه`}
        >
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.map((a) => {
              const active = parseNumber(draft.monthlyInvestmentMillion) === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => onChange('monthlyInvestmentMillion', String(a))}
                  aria-pressed={active}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {formatNumber(a)} م
                </button>
              );
            })}
          </div>
        </Field>

        <Field
          label="تعداد ماه‌های واریز"
          suffix="ماه"
          value={draft.depositMonths}
          error={errors.depositMonths}
          onChange={(v) => onChange('depositMonths', v)}
          hint={
            !errors.depositMonths &&
            `${formatDuration(inputs.depositMonths)} · کل واریزی ${formatCompactToman(depositTotal)}`
          }
        >
          <Range
            min={1}
            max={maxDepositMonths}
            value={Number.isFinite(months) ? Math.min(maxDepositMonths, Math.max(1, months)) : inputs.depositMonths}
            onChange={(v) => onChange('depositMonths', String(v))}
            label="تعداد ماه‌های واریز"
          />
        </Field>

        <Field
          label="مدت کل سرمایه‌گذاری"
          suffix="سال"
          value={draft.totalYears}
          error={errors.totalYears}
          onChange={(v) => onChange('totalYears', v)}
          hint={!errors.totalYears && `${formatNumber(inputs.totalYears * 12)} ماه · حداکثر ${formatNumber(LIMITS.totalYears.max)} سال`}
        >
          <Range min={1} max={30} value={sliderYears} onChange={(v) => onChange('totalYears', String(v))} label="مدت کل سرمایه‌گذاری" />
        </Field>

        <Field
          label="سود ماهانه هر واحد"
          suffix="تومان"
          value={draft.profitPerUnit}
          error={errors.profitPerUnit}
          onChange={(v) => onChange('profitPerUnit', v)}
          thousands
          hint={
            !errors.profitPerUnit &&
            !errors.unitPrice &&
            `نرخ ماهانه ${rate.toLocaleString('fa-IR', { maximumFractionDigits: 2 })}٪ · سالانه ساده ${(rate * 12).toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`
          }
        />

        <Field
          label="قیمت خرید هر واحد"
          suffix="تومان"
          value={draft.unitPrice}
          error={errors.unitPrice}
          onChange={(v) => onChange('unitPrice', v)}
          thousands
          hint={!errors.unitPrice && `هر واحد = ${formatCompactToman(inputs.unitPrice)}`}
        />
      </div>
    </section>
  );
}

export interface FieldProps {
  label: string;
  suffix: string;
  value: string;
  error?: string;
  hint?: string | false;
  onChange: (value: string) => void;
  inputMode?: 'decimal' | 'numeric';
  /** Show the value with thousands separators while not focused. */
  thousands?: boolean;
  children?: ReactNode;
}

export function Field({ label, suffix, value, error, hint, onChange, inputMode = 'numeric', thousands, children }: FieldProps) {
  const id = useId();
  const n = parseNumber(value);
  const shown = thousands && Number.isFinite(n) && Number.isInteger(n) && n >= 0 ? n.toLocaleString('en-US') : value;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-surface transition focus-within:ring-4 ${
          error
            ? 'border-rose-400 focus-within:ring-rose-100'
            : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100'
        }`}
      >
        <input
          id={id}
          type="text"
          dir="ltr"
          inputMode={inputMode}
          autoComplete="off"
          value={shown}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={`${id}-msg`}
          className="tabular w-full min-w-0 bg-transparent px-3 py-2.5 text-left text-base font-semibold text-slate-900 outline-none"
        />
        <span className="shrink-0 border-r border-slate-100 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">{suffix}</span>
      </div>
      <p id={`${id}-msg`} className={`mt-1.5 min-h-[1.25rem] text-xs ${error ? 'text-rose-600' : 'text-slate-500'}`} role={error ? 'alert' : undefined}>
        {error || hint || ''}
      </p>
      {children}
    </div>
  );
}

function Range({ min, max, value, onChange, label }: { min: number; max: number; value: number; onChange: (v: number) => void; label: string }) {
  return (
    <input
      type="range"
      dir="rtl"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full accent-blue-600"
    />
  );
}

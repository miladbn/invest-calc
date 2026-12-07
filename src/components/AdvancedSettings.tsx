import { useEffect, useId, useState } from 'react';
import { millionToToman, yearlySeries } from '../lib/calculator';
import { formatCompact, formatNumber } from '../lib/format';
import { parseNumber, type AdvancedDraft, type AdvancedKey } from '../lib/inputs';
import { currentJalaliMonth, JALALI_MONTH_NAMES, JALALI_YEAR_RANGE, monthDate, type JalaliMonth } from '../lib/jalali';
import { Field } from './SettingsPanel';

interface Props {
  draft: AdvancedDraft;
  errors: Partial<Record<AdvancedKey, string>>;
  onChange: (key: AdvancedKey, value: string) => void;
  totalMonths: number;
  startDate: JalaliMonth;
  onStartDate: (d: JalaliMonth) => void;
  inflationPercent: number;
  onInflation: (percent: number) => void;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Current regular deposit settings, for the yearly deposit preview. */
  monthlyInvestmentMillion: number;
  depositMonths: number;
}

const DOUBLING = 100;

/** Regular monthly deposit for each deposit year, e.g. "سال ۱: ۲ میلیون · سال ۲: ۴ میلیون · …". */
function depositSchedule(monthlyMillion: number, depositMonths: number, growthPercent: number): string {
  const years = Math.ceil(depositMonths / 12);
  const series = yearlySeries(millionToToman(monthlyMillion), growthPercent, years);
  const label = (i: number) => `سال ${formatNumber(i + 1)}: ${formatCompact(series[i])}`;
  if (years <= 5) return series.map((_, i) => label(i)).join(' · ');
  return [0, 1, 2, 3].map(label).join(' · ') + ` · … · ${label(years - 1)}`;
}

const plain = (n: number) => n.toLocaleString('fa-IR', { useGrouping: false });

const pct = (text: string) => {
  const n = parseNumber(text);
  return Number.isFinite(n) && n !== 0;
};

export function AdvancedSettings({
  draft,
  errors,
  onChange,
  totalMonths,
  startDate,
  onStartDate,
  inflationPercent,
  onInflation,
  open,
  onToggle,
  monthlyInvestmentMillion,
  depositMonths,
}: Props) {
  const id = useId();
  const activeCount =
    [draft.depositGrowthPercent, draft.unitPriceGrowthPercent, draft.profitGrowthPercent, draft.payoutFromMonth].filter(pct).length +
    (inflationPercent > 0 ? 1 : 0);

  const payout = parseNumber(draft.payoutFromMonth);
  const growthValue = parseNumber(draft.depositGrowthPercent);
  const growth = Number.isFinite(growthValue) ? growthValue : 0;
  const payoutHint =
    Number.isInteger(payout) && payout >= 1 && payout <= totalMonths
      ? `از ${monthDate(startDate, payout)}`
      : '۰ یعنی هرگز؛ سودها تا پایان دوره سرمایه‌گذاری مجدد می‌شوند';

  return (
    <section className="no-print rounded-3xl border border-slate-200/80 bg-surface shadow-sm">
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-expanded={open}
        aria-controls={`${id}-body`}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-right sm:px-6"
      >
        <span>
          <span className="flex items-center gap-2 text-lg font-bold text-slate-900">
            تنظیمات پیشرفته
            {activeCount > 0 && (
              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">{formatNumber(activeCount)} فعال</span>
            )}
          </span>
          <span className="mt-0.5 block text-sm text-slate-500">
            تاریخ شروع، تورم، افزایش سالانه واریز، تغییر قیمت و سود واحد، و شروع برداشت سود
          </span>
        </span>
        <span className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
          ▼
        </span>
      </button>

      {open && (
        <div id={`${id}-body`} className="border-t border-slate-100 px-5 pt-5 pb-2 sm:px-6">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">تقویم و تورم</h3>
          <div className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
            <StartDatePicker value={startDate} onChange={onStartDate} totalMonths={totalMonths} />
            <InflationField value={inflationPercent} onChange={onInflation} />
          </div>

          <h3 className="mt-2 mb-3 text-sm font-semibold text-slate-800">تغییرات سالانه (از سال دوم، هر سال یک بار)</h3>
          <div className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              label="افزایش سالانه واریز ماهانه"
              suffix="٪ در سال"
              value={draft.depositGrowthPercent}
              error={errors.depositGrowthPercent}
              onChange={(v) => onChange('depositGrowthPercent', v)}
              inputMode="decimal"
              hint={growth === DOUBLING ? 'هر سال دو برابر سال قبل' : 'مثلاً ۲۰ یعنی هر سال واریز ماهانه ۲۰٪ بیشتر می‌شود'}
            >
              <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={growth === DOUBLING}
                  onChange={(e) => onChange('depositGrowthPercent', e.target.checked ? String(DOUBLING) : '0')}
                  className="size-4 accent-blue-600"
                />
                هر سال واریز ماهانه دو برابر شود
              </label>
              {!errors.depositGrowthPercent && growth > 0 && depositMonths > 12 && (
                <p className="mb-3 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs leading-6 text-blue-800">
                  واریز ماهانه: {depositSchedule(monthlyInvestmentMillion, depositMonths, growth)}
                </p>
              )}
            </Field>
            <Field
              label="تغییر سالانه قیمت واحد"
              suffix="٪ در سال"
              value={draft.unitPriceGrowthPercent}
              error={errors.unitPriceGrowthPercent}
              onChange={(v) => onChange('unitPriceGrowthPercent', v)}
              inputMode="decimal"
              hint="عدد منفی یعنی کاهش قیمت"
            />
            <Field
              label="تغییر سالانه سود هر واحد"
              suffix="٪ در سال"
              value={draft.profitGrowthPercent}
              error={errors.profitGrowthPercent}
              onChange={(v) => onChange('profitGrowthPercent', v)}
              inputMode="decimal"
              hint="عدد منفی یعنی کاهش سود"
            />
            <Field
              label="شروع برداشت ماهانه سود از ماه"
              suffix="ماه"
              value={draft.payoutFromMonth}
              error={errors.payoutFromMonth}
              onChange={(v) => onChange('payoutFromMonth', v)}
              hint={payoutHint}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function StartDatePicker({ value, onChange, totalMonths }: { value: JalaliMonth; onChange: (d: JalaliMonth) => void; totalMonths: number }) {
  const id = useId();
  const [yearText, setYearText] = useState(String(value.year));
  useEffect(() => setYearText(String(value.year)), [value.year]);
  const yearNum = parseNumber(yearText);
  const yearError =
    Number.isInteger(yearNum) && yearNum >= JALALI_YEAR_RANGE.min && yearNum <= JALALI_YEAR_RANGE.max
      ? ''
      : `سال بین ${plain(JALALI_YEAR_RANGE.min)} تا ${plain(JALALI_YEAR_RANGE.max)}`;

  return (
    <div className="mb-4">
      <span id={`${id}-label`} className="mb-1.5 block text-sm font-medium text-slate-700">
        ماه شروع سرمایه‌گذاری
      </span>
      <div className="flex gap-2" role="group" aria-labelledby={`${id}-label`}>
        <select
          value={value.month}
          onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
          aria-label="ماه"
          className="h-11 flex-1 rounded-xl border border-slate-200 bg-surface px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
        >
          {JALALI_MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <input
          value={yearText}
          onChange={(e) => {
            setYearText(e.target.value);
            const y = parseNumber(e.target.value);
            if (Number.isInteger(y) && y >= JALALI_YEAR_RANGE.min && y <= JALALI_YEAR_RANGE.max) onChange({ ...value, year: y });
          }}
          inputMode="numeric"
          dir="ltr"
          aria-label="سال"
          aria-invalid={!!yearError}
          className={`tabular h-11 w-24 rounded-xl border bg-surface px-3 text-left font-semibold text-slate-900 outline-none focus:ring-4 ${
            yearError ? 'border-rose-400 focus:ring-rose-100' : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
          }`}
        />
      </div>
      <p className={`mt-1.5 text-xs ${yearError ? 'text-rose-600' : 'text-slate-500'}`}>
        {yearError || (
          <>
            پایان دوره: {monthDate(value, totalMonths)} ·{' '}
            <button type="button" className="text-blue-700 hover:underline" onClick={() => onChange(currentJalaliMonth())}>
              ماه جاری
            </button>
          </>
        )}
      </p>
    </div>
  );
}

function InflationField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (parseNumber(text) !== value) setText(String(value));
  }, [value]);
  const n = parseNumber(text);
  const error = text.trim() === '' ? '' : Number.isNaN(n) || n < 0 || n > 100 ? 'بین ۰ تا ۱۰۰ درصد' : '';
  return (
    <Field
      label="نرخ تورم سالانه"
      suffix="٪ در سال"
      value={text}
      error={error}
      inputMode="decimal"
      onChange={(v) => {
        setText(v);
        const x = parseNumber(v);
        if (v.trim() === '') onChange(0);
        else if (!Number.isNaN(x) && x >= 0 && x <= 100) onChange(x);
      }}
      hint={value > 0 ? 'نتایج «به ارزش امروز» هم نمایش داده می‌شوند' : '۰ یعنی بدون تعدیل تورم'}
    />
  );
}

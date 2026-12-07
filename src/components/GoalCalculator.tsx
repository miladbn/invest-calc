import { useDeferredValue, useId, useMemo } from 'react';
import type { InvestmentInputs } from '../lib/calculator';
import { formatCompactToman, formatDuration, formatNumber, formatDecimal } from '../lib/format';
import { solveRequiredDeposit, solveTimeToTarget } from '../lib/goal';
import { parseNumber } from '../lib/inputs';
import { usePersistentState } from '../hooks/usePersistentState';
import { IconTrend, IconWallet } from './Icons';

interface Props {
  inputs: InvestmentInputs;
  inflationPercent: number;
  dateOf: (month: number) => string;
  onApplyDeposit: (monthlyMillion: number) => void;
}

const PRESETS = [10, 50, 100, 500];

export function GoalCalculator({ inputs, inflationPercent, dateOf, onApplyDeposit }: Props) {
  const id = useId();
  const [targetText, setTargetText] = usePersistentState('goal-target', '50', (r) => (typeof r === 'string' ? r.slice(0, 20) : null));
  const [realWanted, setRealWanted] = usePersistentState('goal-real', false, (r) => (typeof r === 'boolean' ? r : null));
  const real = realWanted && inflationPercent > 0;

  const target = parseNumber(targetText);
  const valid = Number.isFinite(target) && target > 0 && target <= 1_000_000;
  const error = targetText.trim() === '' ? '' : valid ? '' : 'یک عدد مثبت (میلیون تومان) وارد کنید';
  // Solving runs ~25 simulations; defer it so typing stays responsive.
  const deferredTarget = useDeferredValue(valid ? target : NaN);
  const deferredInputs = useDeferredValue(inputs);

  const results = useMemo(() => {
    if (!Number.isFinite(deferredTarget)) return null;
    const toman = deferredTarget * 1_000_000;
    const opts = { real, inflationPercent };
    return {
      deposit: solveRequiredDeposit(deferredInputs, toman, opts),
      time: solveTimeToTarget(deferredInputs, toman, opts),
    };
  }, [deferredTarget, deferredInputs, real, inflationPercent]);

  const currentDeposit = inputs.monthlyInvestmentMillion;

  return (
    <section aria-labelledby={`${id}-title`} className="print-avoid-break print-shadow-none rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm sm:p-6">
      <h2 id={`${id}-title`} className="text-lg font-bold text-slate-900">
        ماشین‌حساب هدف
      </h2>
      <p className="mt-0.5 text-sm text-slate-500">می‌خواهید ماهانه چقدر درآمد داشته باشید؟ مبلغ لازم یا زمان رسیدن به آن را ببینید.</p>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div className="w-full max-w-xs">
          <label htmlFor={`${id}-target`} className="mb-1.5 block text-sm font-medium text-slate-700">
            درآمد ماهانه هدف
          </label>
          <div
            className={`flex items-center overflow-hidden rounded-xl border bg-surface focus-within:ring-4 ${
              error ? 'border-rose-400 focus-within:ring-rose-100' : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100'
            }`}
          >
            <input
              id={`${id}-target`}
              value={targetText}
              onChange={(e) => setTargetText(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              aria-invalid={!!error}
              className="tabular h-11 w-full min-w-0 bg-transparent px-3 text-left text-base font-semibold text-slate-900 outline-none"
            />
            <span className="shrink-0 border-r border-slate-100 bg-slate-50 px-3 py-3 text-xs text-slate-500">میلیون تومان در ماه</span>
          </div>
          {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5 pb-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setTargetText(String(p))}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${target === p ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {formatNumber(p)} م
            </button>
          ))}
        </div>
        <label className={`flex items-center gap-2 pb-2 text-sm ${inflationPercent > 0 ? 'cursor-pointer text-slate-700' : 'text-slate-400'}`}>
          <input
            type="checkbox"
            checked={real}
            disabled={inflationPercent <= 0}
            onChange={(e) => setRealWanted(e.target.checked)}
            className="size-4 accent-blue-600"
          />
          به ارزش امروز
          {inflationPercent <= 0 && <span className="text-xs">(ابتدا نرخ تورم را در تنظیمات پیشرفته وارد کنید)</span>}
        </label>
      </div>

      {results && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-blue-800">
              <IconWallet /> واریز ماهانه لازم
            </p>
            {results.deposit.status === 'ok' ? (
              <>
                <p className="tabular mt-2 text-2xl font-extrabold text-slate-900">
                  {formatDecimal(results.deposit.monthlyMillion)} <span className="text-sm font-medium text-slate-500">میلیون تومان در ماه</span>
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-600">
                  با همین تنظیمات ({formatNumber(inputs.depositMonths)} ماه واریز، {formatNumber(inputs.totalYears)} سال)، در پایان دوره ({dateOf(inputs.totalYears * 12)})
                  درآمد ماهانه به {formatCompactToman(results.deposit.income)}
                  {real ? ' به ارزش امروز' : ''} می‌رسد.
                </p>
                {Math.abs(results.deposit.monthlyMillion - currentDeposit) > 1e-9 && (
                  <button
                    type="button"
                    onClick={() => results.deposit.status === 'ok' && onApplyDeposit(results.deposit.monthlyMillion)}
                    className="mt-3 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    اعمال این مبلغ در تنظیمات
                  </button>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-600">
                حتی با حداکثر مبلغ مجاز هم در این مدت به این هدف نمی‌رسید؛ مدت واریز یا مدت کل را بیشتر کنید.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-profit-ink">
              <IconTrend /> زمان رسیدن با واریز فعلی ({formatDecimal(currentDeposit)} میلیون)
            </p>
            {results.time.status === 'ok' ? (
              <>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{dateOf(results.time.month)}</p>
                <p className="mt-1 text-xs leading-6 text-slate-600">
                  پس از {formatDuration(results.time.month)} (ماه {formatNumber(results.time.month)})، درآمد ماهانه به{' '}
                  {formatCompactToman(results.time.income)}
                  {real ? ' به ارزش امروز' : ''} می‌رسد.
                  {results.time.month > inputs.totalYears * 12 && ' این زمان بعد از پایان مدت فعلی است.'}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-600">
                در ۳۰ سال به این هدف نمی‌رسید؛ درآمد ماهانه در پایان ۳۰ سال حدود {formatCompactToman(results.time.income)}
                {real ? ' به ارزش امروز' : ''} خواهد بود.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

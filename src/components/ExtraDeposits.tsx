import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { millionToToman, type ExtraDeposit } from '../lib/calculator';
import { formatCompactToman, formatNumber, formatToman } from '../lib/format';
import { parseNumber, validateExtraDeposit, MAX_EXTRA_DEPOSITS } from '../lib/inputs';
import { IconPlus, IconTrash } from './Icons';

interface Props {
  extras: ExtraDeposit[];
  totalMonths: number;
  onAdd: (month: number, amountMillion: number) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export interface ExtraDepositsHandle {
  /** Prefills the month field, scrolls the panel into view and focuses the amount field. */
  startForMonth: (month: number) => void;
}

const QUICK_AMOUNTS = [1, 2, 5, 10];

function monthLabel(month: number) {
  const year = Math.ceil(month / 12);
  const m = ((month - 1) % 12) + 1;
  return `سال ${formatNumber(year)}، ماه ${formatNumber(m)}`;
}

export const ExtraDeposits = forwardRef<ExtraDepositsHandle, Props>(function ExtraDeposits(
  { extras, totalMonths, onAdd, onRemove, onClearAll },
  ref,
) {
  const id = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{ month?: string; amount?: string }>({});
  const [confirmClear, setConfirmClear] = useState(false);

  useImperativeHandle(ref, () => ({
    startForMonth(m: number) {
      setMonth(String(m));
      setErrors({});
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => amountRef.current?.focus({ preventScroll: true }), 350);
    },
  }));

  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  const submit = () => {
    if (extras.length >= MAX_EXTRA_DEPOSITS) {
      setErrors({ amount: `حداکثر ${formatNumber(MAX_EXTRA_DEPOSITS)} واریزی اضافه` });
      return;
    }
    const v = validateExtraDeposit(month, amount, totalMonths);
    setErrors(v.errors);
    if (!v.value) return;
    onAdd(v.value.month, v.value.amountMillion);
    setAmount('');
    amountRef.current?.focus();
  };

  const sorted = [...extras].sort((a, b) => a.month - b.month);
  const inRange = sorted.filter((e) => e.month <= totalMonths);
  const total = inRange.reduce((acc, e) => acc + millionToToman(e.amountMillion), 0n);
  const parsedMonth = parseNumber(month);
  const monthHint = Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= totalMonths ? monthLabel(parsedMonth) : '';

  return (
    <section
      ref={sectionRef}
      aria-labelledby={`${id}-title`}
      className="print-avoid-break print-shadow-none rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold text-slate-900">
            واریزی‌های اضافه (یک‌باره)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            مبلغی که در یک ماه مشخص علاوه بر واریز ماهانه می‌گذارید؛ واحدهای آن از همان ماه سود می‌دهند.
          </p>
        </div>
        {extras.length > 0 && (
          <div className="no-print flex items-center gap-2 text-sm">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700">
              مجموع: {formatCompactToman(total)}
            </span>
            <button
              type="button"
              onClick={() => (confirmClear ? (onClearAll(), setConfirmClear(false)) : setConfirmClear(true))}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                confirmClear ? 'bg-rose-600 text-white hover:bg-rose-700' : 'text-slate-500 hover:bg-rose-50 hover:text-rose-600'
              }`}
            >
              {confirmClear ? 'برای حذف همه دوباره بزنید' : 'حذف همه'}
            </button>
          </div>
        )}
      </div>

      <form
        className="no-print mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div>
          <label htmlFor={`${id}-month`} className="mb-1.5 block text-sm font-medium text-slate-700">
            شماره ماه
          </label>
          <input
            id={`${id}-month`}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            inputMode="numeric"
            dir="ltr"
            placeholder="مثلاً ۲"
            aria-invalid={!!errors.month}
            aria-describedby={`${id}-month-msg`}
            className={`tabular h-11 w-full rounded-xl border px-3 text-left font-semibold outline-none focus:ring-4 ${
              errors.month ? 'border-rose-400 focus:ring-rose-100' : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
            }`}
          />
          <p id={`${id}-month-msg`} className={`mt-1 min-h-5 text-xs ${errors.month ? 'text-rose-600' : 'text-slate-500'}`}>
            {errors.month || monthHint || `از ۱ تا ${formatNumber(totalMonths)}`}
          </p>
        </div>
        <div>
          <label htmlFor={`${id}-amount`} className="mb-1.5 block text-sm font-medium text-slate-700">
            مبلغ اضافه
          </label>
          <div
            className={`flex items-center overflow-hidden rounded-xl border bg-white focus-within:ring-4 ${
              errors.amount ? 'border-rose-400 focus-within:ring-rose-100' : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100'
            }`}
          >
            <input
              id={`${id}-amount`}
              ref={amountRef}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              placeholder="مثلاً ۲"
              aria-invalid={!!errors.amount}
              aria-describedby={`${id}-amount-msg`}
              className="tabular h-11 w-full min-w-0 bg-transparent px-3 text-left font-semibold outline-none"
            />
            <span className="shrink-0 border-r border-slate-100 bg-slate-50 px-3 py-3 text-xs text-slate-500">میلیون تومان</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {QUICK_AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAmount(String(a))}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                {formatNumber(a)} م
              </button>
            ))}
            <span id={`${id}-amount-msg`} className={`text-xs ${errors.amount ? 'text-rose-600' : 'text-slate-500'}`}>
              {errors.amount}
            </span>
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 sm:mt-7"
        >
          <IconPlus /> افزودن
        </button>
      </form>

      {sorted.length === 0 ? (
        <p className="no-print mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-500">
          هنوز واریزی اضافه‌ای ثبت نشده است. می‌توانید از جدول ماهانه هم روی دکمه «+» کنار هر ماه بزنید.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((e) => {
            const outside = e.month > totalMonths;
            return (
              <li
                key={e.id}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${
                  outside ? 'border-dashed border-slate-200 bg-slate-50 opacity-70' : 'border-blue-100 bg-blue-50/50'
                }`}
              >
                <span className="tabular grid size-10 shrink-0 place-items-center rounded-xl bg-white text-sm font-bold text-blue-700 ring-1 ring-blue-100">
                  {formatNumber(e.month)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="tabular text-sm font-semibold text-slate-900">{formatToman(millionToToman(e.amountMillion))}</p>
                  <p className="text-xs text-slate-500">{outside ? 'خارج از مدت سرمایه‌گذاری — محاسبه نمی‌شود' : monthLabel(e.month)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(e.id)}
                  className="no-print grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`حذف واریزی اضافه ماه ${e.month}`}
                >
                  <IconTrash />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});

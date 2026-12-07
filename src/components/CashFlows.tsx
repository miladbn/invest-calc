import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { millionToToman, recurringMonths, type ExtraDeposit, type RecurringDeposit, type Withdrawal } from '../lib/calculator';
import { formatCompactToman, formatNumber, formatToman, formatDecimal } from '../lib/format';
import { MAX_EXTRA_DEPOSITS, parseNumber, validateExtraDeposit, validateRecurring } from '../lib/inputs';
import { monthDate, type JalaliMonth } from '../lib/jalali';
import { IconPlus, IconTrash } from './Icons';

type Tab = 'extra' | 'recurring' | 'withdrawal';

interface Props {
  totalMonths: number;
  startDate: JalaliMonth;
  extras: ExtraDeposit[];
  recurring: RecurringDeposit[];
  withdrawals: Withdrawal[];
  /** Uncovered part of a requested withdrawal, per month. */
  shortfalls: Map<number, bigint>;
  onExtrasChange: (list: ExtraDeposit[]) => void;
  onRecurringChange: (list: RecurringDeposit[]) => void;
  onWithdrawalsChange: (list: Withdrawal[]) => void;
  newId: () => string;
  onNotify: (message: string) => void;
}

export interface CashFlowsHandle {
  /** Opens the one-time deposit tab with the month prefilled. */
  startForMonth: (month: number) => void;
}

const QUICK_AMOUNTS = [1, 2, 5, 10];

function monthLabel(month: number, start: JalaliMonth) {
  const year = Math.ceil(month / 12);
  const m = ((month - 1) % 12) + 1;
  return `${monthDate(start, month)} · سال ${formatNumber(year)}، ماه ${formatNumber(m)}`;
}

export const CashFlows = forwardRef<CashFlowsHandle, Props>(function CashFlows(props, ref) {
  const { extras, recurring, withdrawals, totalMonths } = props;
  const [tab, setTab] = useState<Tab>('extra');
  const sectionRef = useRef<HTMLElement>(null);
  const oneTimeRef = useRef<OneTimeHandle>(null);
  const pending = useRef<number | null>(null);

  useImperativeHandle(ref, () => ({
    startForMonth(month: number) {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (tab === 'extra') oneTimeRef.current?.prefill(month);
      else {
        pending.current = month;
        setTab('extra');
      }
    },
  }));

  useEffect(() => {
    if (tab === 'extra' && pending.current !== null) {
      oneTimeRef.current?.prefill(pending.current);
      pending.current = null;
    }
  }, [tab]);

  const extraTotal = extras.filter((e) => e.month <= totalMonths).reduce((a, e) => a + millionToToman(e.amountMillion), 0n);
  const recurringTotal = recurring.reduce((a, r) => a + millionToToman(r.amountMillion) * BigInt(recurringMonths(r, totalMonths).length), 0n);
  const withdrawalTotal = withdrawals.filter((w) => w.month <= totalMonths).reduce((a, w) => a + millionToToman(w.amountMillion), 0n);

  const tabs: { value: Tab; label: string; count: number }[] = [
    { value: 'extra', label: 'واریز یک‌باره', count: extras.length },
    { value: 'recurring', label: 'واریز دوره‌ای', count: recurring.length },
    { value: 'withdrawal', label: 'برداشت', count: withdrawals.length },
  ];

  return (
    <section ref={sectionRef} aria-labelledby="cashflows-title" className="print-avoid-break print-shadow-none rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="cashflows-title" className="text-lg font-bold text-slate-900">
            واریزها و برداشت‌های اضافه
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">علاوه بر واریز ماهانه: مبلغ یک‌باره، واریز تکراری (مثل پاداش سالانه) یا برداشت نقدی.</p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {extraTotal + recurringTotal > 0n && (
            <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700">واریز اضافه: {formatCompactToman(extraTotal + recurringTotal)}</span>
          )}
          {withdrawalTotal > 0n && (
            <span className="rounded-full bg-rose-50 px-3 py-1 font-medium text-rose-700">برداشت: {formatCompactToman(withdrawalTotal)}</span>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="نوع جریان نقدی" className="no-print mt-4 inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === t.value ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
            {t.count > 0 && <span className="mr-1.5 rounded-full bg-slate-200 px-1.5 text-xs text-slate-700">{formatNumber(t.count)}</span>}
          </button>
        ))}
      </div>

      <div className="mt-4" role="tabpanel">
        {tab === 'extra' && (
          <OneTimeFlows
            ref={oneTimeRef}
            kind="deposit"
            items={extras}
            totalMonths={totalMonths}
            startDate={props.startDate}
            onChange={props.onExtrasChange}
            newId={props.newId}
            onNotify={props.onNotify}
          />
        )}
        {tab === 'recurring' && (
          <RecurringFlows
            items={recurring}
            totalMonths={totalMonths}
            startDate={props.startDate}
            onChange={props.onRecurringChange}
            newId={props.newId}
            onNotify={props.onNotify}
          />
        )}
        {tab === 'withdrawal' && (
          <OneTimeFlows
            kind="withdrawal"
            items={withdrawals}
            totalMonths={totalMonths}
            startDate={props.startDate}
            shortfalls={props.shortfalls}
            onChange={props.onWithdrawalsChange}
            newId={props.newId}
            onNotify={props.onNotify}
          />
        )}
      </div>
    </section>
  );
});

// ---------- One-time deposits / withdrawals ----------

interface OneTimeHandle {
  prefill: (month: number) => void;
}

interface OneTimeProps {
  kind: 'deposit' | 'withdrawal';
  items: (ExtraDeposit | Withdrawal)[];
  totalMonths: number;
  startDate: JalaliMonth;
  shortfalls?: Map<number, bigint>;
  onChange: (list: (ExtraDeposit | Withdrawal)[]) => void;
  newId: () => string;
  onNotify: (message: string) => void;
}

const OneTimeFlows = forwardRef<OneTimeHandle, OneTimeProps>(function OneTimeFlows(
  { kind, items, totalMonths, startDate, shortfalls, onChange, newId, onNotify },
  ref,
) {
  const id = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{ month?: string; amount?: string }>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const isW = kind === 'withdrawal';

  useImperativeHandle(ref, () => ({
    prefill(m: number) {
      setMonth(String(m));
      setErrors({});
      setTimeout(() => amountRef.current?.focus({ preventScroll: true }), 350);
    },
  }));

  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  const submit = () => {
    if (items.length >= MAX_EXTRA_DEPOSITS) {
      setErrors({ amount: `حداکثر ${formatNumber(MAX_EXTRA_DEPOSITS)} مورد` });
      return;
    }
    const v = validateExtraDeposit(month, amount, totalMonths);
    setErrors(v.errors);
    if (!v.value) return;
    onChange([...items, { id: newId(), ...v.value }]);
    onNotify(`${isW ? 'برداشت' : 'واریزی اضافه'} ${formatDecimal(v.value.amountMillion)} میلیونی در ماه ${formatNumber(v.value.month)} ثبت شد`);
    setAmount('');
    amountRef.current?.focus();
  };

  const sorted = [...items].sort((a, b) => a.month - b.month);
  const parsedMonth = parseNumber(month);
  const monthHint = Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= totalMonths ? monthLabel(parsedMonth, startDate) : '';
  const accent = isW
    ? { btn: 'bg-rose-600 hover:bg-rose-700', item: 'border-rose-100 bg-rose-50/50', badge: 'text-rose-700 ring-rose-100' }
    : { btn: 'bg-blue-600 hover:bg-blue-700', item: 'border-blue-100 bg-blue-50/50', badge: 'text-blue-700 ring-blue-100' };

  return (
    <div>
      <p className="mb-3 text-sm text-slate-500">
        {isW
          ? 'برداشت در پایان ماه انجام می‌شود: اول از ذخیره سود، بعد از باقی‌مانده واریزی و در صورت نیاز با فروش واحد.'
          : 'واحدهای خریداری‌شده با این مبلغ از همان ماه سود می‌دهند. از جدول ماهانه هم با دکمه «+» می‌توانید اضافه کنید.'}
      </p>
      <form
        className="no-print grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-start"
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
            className={`tabular h-11 w-full rounded-xl border bg-surface px-3 text-left font-semibold text-slate-900 outline-none focus:ring-4 ${
              errors.month ? 'border-rose-400 focus:ring-rose-100' : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
            }`}
          />
          <p id={`${id}-month-msg`} className={`mt-1 min-h-5 text-xs ${errors.month ? 'text-rose-600' : 'text-slate-500'}`}>
            {errors.month || monthHint || `از ۱ تا ${formatNumber(totalMonths)}`}
          </p>
        </div>
        <div>
          <label htmlFor={`${id}-amount`} className="mb-1.5 block text-sm font-medium text-slate-700">
            {isW ? 'مبلغ برداشت' : 'مبلغ اضافه'}
          </label>
          <div
            className={`flex items-center overflow-hidden rounded-xl border bg-surface focus-within:ring-4 ${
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
              className="tabular h-11 w-full min-w-0 bg-transparent px-3 text-left font-semibold text-slate-900 outline-none"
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
        <button type="submit" className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-medium text-white shadow-sm sm:mt-7 ${accent.btn}`}>
          <IconPlus /> افزودن
        </button>
      </form>

      {sorted.length === 0 ? (
        <p className="no-print mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-500">
          {isW ? 'هنوز برداشتی ثبت نشده است.' : 'هنوز واریزی اضافه‌ای ثبت نشده است.'}
        </p>
      ) : (
        <>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((e) => {
              const outside = e.month > totalMonths;
              const short = shortfalls?.get(e.month) ?? 0n;
              return (
                <li
                  key={e.id}
                  className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${outside ? 'border-dashed border-slate-200 bg-slate-50 opacity-70' : accent.item}`}
                >
                  <span className={`tabular grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-sm font-bold ring-1 ${accent.badge}`}>
                    {formatNumber(e.month)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="tabular text-sm font-semibold text-slate-900">
                      {isW ? '−' : '+'}
                      {formatToman(millionToToman(e.amountMillion))}
                    </p>
                    <p className="text-xs text-slate-500">{outside ? 'خارج از مدت سرمایه‌گذاری — محاسبه نمی‌شود' : monthLabel(e.month, startDate)}</p>
                    {short > 0n && <p className="text-xs font-medium text-rose-600">دارایی کافی نبود؛ {formatCompactToman(short)} برداشت نشد</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onChange(items.filter((x) => x.id !== e.id))}
                    className="no-print grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`حذف ${isW ? 'برداشت' : 'واریزی اضافه'} ماه ${e.month}`}
                  >
                    <IconTrash />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="no-print mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => (confirmClear ? (onChange([]), setConfirmClear(false)) : setConfirmClear(true))}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                confirmClear ? 'bg-rose-600 text-white hover:bg-rose-700' : 'text-slate-500 hover:bg-rose-50 hover:text-rose-600'
              }`}
            >
              {confirmClear ? 'برای حذف همه دوباره بزنید' : 'حذف همه'}
            </button>
          </div>
        </>
      )}
    </div>
  );
});

// ---------- Recurring deposits ----------

const INTERVAL_PRESETS = [
  { months: 1, label: 'ماهانه' },
  { months: 3, label: 'سه‌ماهه' },
  { months: 6, label: 'شش‌ماهه' },
  { months: 12, label: 'سالانه' },
];

function RecurringFlows({
  items,
  totalMonths,
  startDate,
  onChange,
  newId,
  onNotify,
}: {
  items: RecurringDeposit[];
  totalMonths: number;
  startDate: JalaliMonth;
  onChange: (list: RecurringDeposit[]) => void;
  newId: () => string;
  onNotify: (message: string) => void;
}) {
  const id = useId();
  const [amount, setAmount] = useState('');
  const [start, setStart] = useState('12');
  const [interval, setIntervalText] = useState('12');
  const [end, setEnd] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; start?: string; interval?: string; end?: string }>({});

  const submit = () => {
    const v = validateRecurring(amount, start, interval, end, totalMonths);
    setErrors(v.errors);
    if (!v.value) return;
    if (items.length >= 50) {
      setErrors({ amount: 'حداکثر ۵۰ مورد' });
      return;
    }
    onChange([...items, { id: newId(), ...v.value }]);
    onNotify(`واریز دوره‌ای ${formatDecimal(v.value.amountMillion)} میلیونی ثبت شد`);
    setAmount('');
  };

  const field = (key: 'amount' | 'start' | 'interval' | 'end', label: string, value: string, set: (v: string) => void, hint: string, suffix: string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-surface focus-within:ring-4 ${
          errors[key] ? 'border-rose-400 focus-within:ring-rose-100' : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100'
        }`}
      >
        <input
          id={`${id}-${key}`}
          value={value}
          onChange={(e) => set(e.target.value)}
          inputMode={key === 'amount' ? 'decimal' : 'numeric'}
          dir="ltr"
          aria-invalid={!!errors[key]}
          aria-describedby={`${id}-${key}-msg`}
          className="tabular h-11 w-full min-w-0 bg-transparent px-3 text-left font-semibold text-slate-900 outline-none"
        />
        <span className="shrink-0 border-r border-slate-100 bg-slate-50 px-3 py-3 text-xs text-slate-500">{suffix}</span>
      </div>
      <p id={`${id}-${key}-msg`} className={`mt-1 min-h-5 text-xs ${errors[key] ? 'text-rose-600' : 'text-slate-500'}`}>
        {errors[key] || hint}
      </p>
    </div>
  );

  const s = parseNumber(start);
  const e = parseNumber(end);
  const iv = parseNumber(interval);

  return (
    <div>
      <p className="mb-3 text-sm text-slate-500">مبلغی که هر چند ماه یک بار تکرار می‌شود؛ مثلاً پاداش آخر سال: هر ۱۲ ماه، از ماه ۱۲.</p>
      <form
        className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-start"
        onSubmit={(ev) => {
          ev.preventDefault();
          submit();
        }}
        noValidate
      >
        {field('amount', 'مبلغ هر بار', amount, setAmount, 'میلیون تومان', 'میلیون')}
        {field('interval', 'هر چند ماه', interval, setIntervalText, INTERVAL_PRESETS.find((p) => p.months === iv)?.label ?? '', 'ماه')}
        {field('start', 'از ماه', start, setStart, Number.isInteger(s) && s >= 1 && s <= totalMonths ? monthDate(startDate, s) : '', 'ماه')}
        {field('end', 'تا ماه (اختیاری)', end, setEnd, end.trim() === '' ? 'خالی = تا پایان دوره' : Number.isInteger(e) && e >= 1 ? monthDate(startDate, e) : '', 'ماه')}
        <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 lg:mt-7">
          <IconPlus /> افزودن
        </button>
      </form>
      <div className="no-print mt-1 flex flex-wrap gap-1.5">
        {INTERVAL_PRESETS.map((p) => (
          <button
            key={p.months}
            type="button"
            onClick={() => setIntervalText(String(p.months))}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ${iv === p.months ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="no-print mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-500">هنوز واریز دوره‌ای ثبت نشده است.</p>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {items.map((r) => {
            const months = recurringMonths(r, totalMonths);
            const total = millionToToman(r.amountMillion) * BigInt(months.length);
            const every = INTERVAL_PRESETS.find((p) => p.months === r.intervalMonths)?.label ?? `هر ${formatNumber(r.intervalMonths)} ماه`;
            return (
              <li key={r.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${months.length ? 'border-blue-100 bg-blue-50/50' : 'border-dashed border-slate-200 opacity-70'}`}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-xs font-bold text-blue-700 ring-1 ring-blue-100">
                  ×{formatNumber(months.length)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="tabular text-sm font-semibold text-slate-900">
                    {formatToman(millionToToman(r.amountMillion))} · {every}
                  </p>
                  <p className="text-xs text-slate-500">
                    از {monthDate(startDate, r.startMonth)} {r.endMonth ? `تا ${monthDate(startDate, r.endMonth)}` : 'تا پایان دوره'} · جمع {formatCompactToman(total)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(items.filter((x) => x.id !== r.id))}
                  className="no-print grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`حذف واریز دوره‌ای ${r.amountMillion} میلیون`}
                >
                  <IconTrash />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

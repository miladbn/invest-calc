import { Fragment, useMemo, useState } from 'react';
import { oneOf, usePersistentState } from '../hooks/usePersistentState';
import type { MonthRecord } from '../lib/calculator';
import { COLUMNS, cellValue, type ColumnDef, type ColumnKey } from '../lib/columns';
import { formatNumber } from '../lib/format';
import { normalizeNumericText } from '../lib/inputs';
import { IconChevron, IconPlus, IconSearch, IconSort } from './Icons';

interface Props {
  records: MonthRecord[];
  depositMonths: number;
  /** Opens the extra-deposit form for the given month. */
  onAddExtra?: (month: number) => void;
  /** Columns to show (defaults to the fixed set). */
  columns?: ColumnDef[];
  /** Calendar label for a simulation month, e.g. "مهر ۱۴۱۲". */
  dateOf?: (month: number) => string;
  /** Opens the month detail (daily income) view. */
  onSelectMonth?: (month: number) => void;
}

type RowFilter = 'all' | 'deposit' | 'extra' | 'profitPurchase' | 'noDeposit';

const ROW_FILTERS: { value: RowFilter; label: string }[] = [
  { value: 'all', label: 'همه ماه‌ها' },
  { value: 'deposit', label: 'ماه‌های واریز' },
  { value: 'extra', label: 'واریزی اضافه' },
  { value: 'noDeposit', label: 'بدون واریز' },
  { value: 'profitPurchase', label: 'خرید واحد از سود' },
];

const SUM_KEYS: ColumnKey[] = ['contribution', 'extraContribution', 'unitsFromContribution', 'monthlyProfit', 'unitsFromProfit'];

export function MonthlyTable({ records, depositMonths, onAddExtra, columns = COLUMNS, dateOf, onSelectMonth }: Props) {
  const totalYears = records.length ? records[records.length - 1].year : 0;
  const [year, setYear] = usePersistentState<number | 'all'>('table-year', 'all', (raw) =>
    raw === 'all' || (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 30) ? (raw as number | 'all') : null,
  );
  const [query, setQuery] = useState('');
  const [rowFilter, setRowFilter] = usePersistentState<RowFilter>(
    'table-filter',
    'all',
    oneOf<RowFilter>('all', 'deposit', 'extra', 'profitPurchase', 'noDeposit'),
  );
  const [sort, setSort] = usePersistentState<{ key: ColumnKey; dir: 'asc' | 'desc' }>('table-sort', { key: 'month', dir: 'asc' }, (raw) => {
    const r = raw as { key?: unknown; dir?: unknown } | null;
    return r && [...COLUMNS, ...columns].some((c) => c.key === r.key) && (r.dir === 'asc' || r.dir === 'desc')
      ? { key: r.key as ColumnKey, dir: r.dir }
      : null;
  });

  const activeYear = year !== 'all' && year > totalYears ? 'all' : year;

  const rows = useMemo(() => {
    const q = normalizeNumericText(query);
    let list = records;
    if (activeYear !== 'all') list = list.filter((r) => r.year === activeYear);
    if (rowFilter === 'deposit') list = list.filter((r) => r.contribution > 0n);
    if (rowFilter === 'extra') list = list.filter((r) => r.extraContribution > 0n);
    if (rowFilter === 'noDeposit') list = list.filter((r) => r.contribution === 0n);
    if (rowFilter === 'profitPurchase') list = list.filter((r) => r.unitsFromProfit > 0n);
    if (q)
      list = list.filter(
        (r) => columns.some((c) => cellValue(r, c.key).toString().includes(q)) || (dateOf && normalizeNumericText(dateOf(r.month)).includes(q)),
      );
    const sorted = [...list].sort((a, b) => {
      const x = cellValue(a, sort.key);
      const y = cellValue(b, sort.key);
      const cmp = x < y ? -1 : x > y ? 1 : a.month - b.month;
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [records, activeYear, rowFilter, query, sort, columns, dateOf]);

  const sums = useMemo(() => {
    const s: Partial<Record<ColumnKey, bigint>> = {};
    for (const k of SUM_KEYS) s[k] = rows.reduce((acc, r) => acc + (cellValue(r, k) as bigint), 0n);
    return s;
  }, [rows]);

  const toggleSort = (key: ColumnKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const stepYear = (delta: number) => {
    setYear((y) => {
      const cur = y === 'all' ? (delta > 0 ? 0 : totalYears + 1) : y;
      const next = cur + delta;
      return next < 1 || next > totalYears ? 'all' : next;
    });
  };

  return (
    <section aria-labelledby="table-title" className="print-shadow-none rounded-3xl border border-slate-200/80 bg-surface shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="table-title" className="text-lg font-bold text-slate-900">
              جدول کامل ماهانه
            </h2>
            <p className="text-sm text-slate-500">
              {formatNumber(rows.length)} ردیف از {formatNumber(records.length)} ماه
              {activeYear !== 'all' && ` · سال ${formatNumber(activeYear)}`}
              {activeYear !== 'all' && dateOf && ` (${dateOf((activeYear - 1) * 12 + 1)} تا ${dateOf(activeYear * 12)})`}
            </p>
          </div>

          <div className="no-print flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepYear(-1)}
              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="سال قبل"
            >
              <IconChevron />
            </button>
            <select
              value={activeYear}
              onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="h-9 rounded-lg border border-slate-200 bg-surface px-3 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              aria-label="فیلتر سال"
            >
              <option value="all">همه سال‌ها</option>
              {Array.from({ length: totalYears }, (_, i) => i + 1).map((y) => (
                <option key={y} value={y}>
                  سال {formatNumber(y)} ({dateOf ? `${dateOf((y - 1) * 12 + 1)} تا ${dateOf(y * 12)}` : `ماه ${formatNumber((y - 1) * 12 + 1)} تا ${formatNumber(y * 12)}`})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => stepYear(1)}
              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="سال بعد"
            >
              <IconChevron className="rotate-180" />
            </button>
          </div>
        </div>

        <div className="no-print flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <label className="relative block md:w-72">
            <span className="sr-only">جستجو در جدول</span>
            <IconSearch className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی عدد یا تاریخ، مثلاً ۱۲۰ یا مهر ۱۴۱۰…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-surface pr-9 pl-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ROW_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setRowFilter(f.value)}
                aria-pressed={rowFilter === f.value}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  rowFilter === f.value ? 'bg-ink text-ink-contrast' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="print-table-scroll max-h-[640px] overflow-auto">
        <table className="tabular w-full min-w-[1300px] border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((c) => {
                const active = sort.key === c.key;
                return (
                  <Fragment key={c.key}>
                  <th
                    scope="col"
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="border-b border-slate-200 bg-slate-50 px-3 py-0 text-right align-bottom text-xs font-semibold text-slate-600"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(c.key)}
                      className={`flex w-full items-center gap-1 py-3 text-right leading-5 hover:text-slate-900 ${active ? 'text-slate-900' : ''}`}
                    >
                      <span>{c.label}</span>
                      <span className={`no-print shrink-0 ${active ? 'text-blue-600' : 'text-slate-300'}`} aria-hidden>
                        {active ? (sort.dir === 'asc' ? '▲' : '▼') : <IconSort />}
                      </span>
                    </button>
                  </th>
                  {c.key === 'month' && dateOf && (
                    <th scope="col" className="border-b border-slate-200 bg-slate-50 px-3 py-3 text-right align-bottom text-xs font-semibold text-slate-600">
                      تاریخ
                    </th>
                  )}
                  </Fragment>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.month}
                onClick={onSelectMonth ? () => onSelectMonth(r.month) : undefined}
                onKeyDown={
                  onSelectMonth
                    ? (e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onSelectMonth(r.month);
                        }
                      }
                    : undefined
                }
                tabIndex={onSelectMonth ? 0 : undefined}
                title={onSelectMonth ? 'نمایش جزئیات و درآمد روزانه این ماه' : undefined}
                className={`group transition-colors hover:bg-blue-50/60 focus-visible:bg-blue-50 focus-visible:outline-none ${onSelectMonth ? 'cursor-pointer' : ''} ${r.extraContribution > 0n ? 'bg-blue-50/40' : ''} ${r.month === depositMonths ? 'shadow-[inset_0_-2px_0_#93c5fd]' : ''} ${
                  r.monthOfYear === 12 ? '[&>td]:border-b-slate-200' : ''
                }`}
              >
                {columns.map((c) => {
                  const v = cellValue(r, c.key);
                  const zero = v === 0n || v === 0;
                  const tone =
                    c.kind === 'index'
                      ? 'font-medium text-slate-900'
                      : zero
                        ? 'text-slate-300'
                        : c.tone === 'profit'
                          ? 'text-profit-ink'
                          : c.tone === 'invest'
                            ? 'text-blue-700'
                            : 'text-slate-700';
                  const emph = c.key === 'unitsFromProfit' && !zero ? 'font-bold' : '';
                  return (
                    <Fragment key={c.key}>
                    <td className={`whitespace-nowrap border-b border-slate-100 px-3 py-2 ${tone} ${emph}`}>
                      {c.key === 'month' && onAddExtra ? (
                        <span className="flex items-center justify-between gap-2">
                          {formatNumber(v)}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddExtra(r.month);
                            }}
                            title={`واریزی اضافه در ماه ${r.month}`}
                            aria-label={`افزودن واریزی اضافه در ماه ${r.month}`}
                            className="no-print grid size-6 place-items-center rounded-md text-blue-600 opacity-0 ring-1 ring-blue-200 transition group-hover:opacity-100 hover:bg-blue-600 hover:text-white focus-visible:opacity-100"
                          >
                            <IconPlus />
                          </button>
                        </span>
                      ) : (
                        formatNumber(v)
                      )}
                    </td>
                    {c.key === 'month' && dateOf && (
                      <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-slate-600">{dateOf(r.month)}</td>
                    )}
                    </Fragment>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + (dateOf ? 1 : 0)} className="px-3 py-12 text-center text-slate-500">
                  ردیفی با این فیلترها پیدا نشد.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="sticky bottom-0">
              <tr className="bg-slate-50 font-semibold text-slate-800">
                {dateOf && <td className="border-t border-slate-200 bg-slate-50" />}
                {columns.map((c, i) => (
                  <td key={c.key} className="whitespace-nowrap border-t border-slate-200 bg-slate-50 px-3 py-2.5">
                    {i === 0 ? 'جمع ردیف‌ها' : sums[c.key] !== undefined ? formatNumber(sums[c.key]!) : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="px-5 py-3 text-xs text-slate-500 sm:px-6">
        برای دیدن جزئیات و درآمد روزانه، روی هر ماه کلیک کنید. خط آبی زیر ردیف، آخرین ماه واریز را نشان می‌دهد. واحدهای خریداری‌شده از سود از ماه بعد در محاسبه سود شرکت می‌کنند.
      </p>
    </section>
  );
}

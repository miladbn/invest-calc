import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { MonthRecord } from '../lib/calculator';
import { splitEvenly } from '../lib/daily';
import { formatCompactToman, formatNumber, formatToman } from '../lib/format';
import { addMonths, daysOfJalaliMonth, formatJalali, type JalaliMonth } from '../lib/jalali';
import { IconChevron, IconX } from './Icons';

interface Props {
  /** Simulation month to show, or null when closed. */
  month: number | null;
  records: MonthRecord[];
  startDate: JalaliMonth;
  onNavigate: (month: number) => void;
  onClose: () => void;
}

export function MonthDetail({ month, records, startDate, onNavigate, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const record = month ? records[month - 1] : undefined;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (record && !d.open) d.showModal();
    else if (!record && d.open) d.close();
  }, [record]);

  const calendar = record ? addMonths(startDate, record.month) : null;
  const days = useMemo(() => (calendar ? daysOfJalaliMonth(calendar) : []), [calendar?.year, calendar?.month]);
  const daily = useMemo(() => (record ? splitEvenly(record.monthlyProfit, days.length) : []), [record, days.length]);
  const runningTotals = useMemo(() => {
    let sum = 0n;
    return daily.map((x) => (sum += x));
  }, [daily]);

  const last = records.length;
  const go = (m: number) => m >= 1 && m <= last && onNavigate(m);

  return (
    <dialog
      ref={ref}
      dir="rtl"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      onKeyDown={(e) => {
        // RTL: the left arrow moves forward in time
        if (!record) return;
        if (e.key === 'ArrowLeft') go(record.month + 1);
        if (e.key === 'ArrowRight') go(record.month - 1);
      }}
      aria-labelledby="month-detail-title"
      className="m-auto max-h-[92vh] w-[min(96vw,860px)] overflow-hidden rounded-3xl bg-surface p-0 text-slate-900 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      {record && calendar && (
        <div className="flex max-h-[92vh] flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 id="month-detail-title" className="text-lg font-bold text-slate-900">
                {formatJalali(calendar)}
              </h2>
              <p className="text-xs text-slate-500">
                ماه {formatNumber(record.month)} از {formatNumber(last)} · سال {formatNumber(record.year)}، ماه {formatNumber(record.monthOfYear)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => go(record.month - 1)}
                disabled={record.month <= 1}
                aria-label="ماه قبل"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <IconChevron />
              </button>
              <button
                type="button"
                onClick={() => go(record.month + 1)}
                disabled={record.month >= last}
                aria-label="ماه بعد"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <IconChevron className="rotate-180" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن"
                className="mr-2 grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <IconX />
              </button>
            </div>
          </header>

          <div className="overflow-y-auto px-5 py-5 sm:px-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="درآمد این ماه" value={formatToman(record.monthlyProfit)} tone="profit" />
              <Stat
                label="میانگین درآمد روزانه"
                value={formatToman(days.length ? record.monthlyProfit / BigInt(days.length) : 0n)}
                sub={`${formatNumber(days.length)} روز`}
                tone="profit"
              />
              <Stat label="واحدهای فعال" value={`${formatNumber(record.activeUnits)} واحد`} />
              <Stat label="درآمد ماه بعد" value={formatCompactToman(record.nextMonthlyProfit)} sub="با واحدهای پایان این ماه" />
              <Stat label="واریزی این ماه" value={formatToman(record.contribution)} tone="invest" />
              <Stat label="واحد خریداری‌شده" value={`${formatNumber(record.unitsFromContribution)} از واریزی · ${formatNumber(record.unitsFromProfit)} از سود`} />
              <Stat label="ذخیره سود پایان ماه" value={formatToman(record.profitReserve)} />
              <Stat label="کل واحدها در پایان ماه" value={`${formatNumber(record.totalUnits)} واحد`} />
            </div>

            {(record.payout > 0n || record.withdrawal > 0n) && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {record.payout > 0n && <>سود این ماه به شما پرداخت می‌شود ({formatToman(record.payout)}). </>}
                {record.withdrawal > 0n && <>برداشت این ماه: {formatToman(record.withdrawal)}.</>}
              </p>
            )}

            <h3 className="mt-6 mb-2 font-semibold text-slate-900">درآمد روزانه</h3>
            <p className="mb-3 text-xs leading-6 text-slate-500">
              در این مدل سود به‌صورت ماهانه محاسبه می‌شود؛ اینجا سود این ماه به‌طور مساوی بین {formatNumber(days.length)} روز آن تقسیم شده است (به
              تومان گرد شده و جمع روزها دقیقاً برابر سود ماه است).
            </p>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="tabular w-full min-w-[480px] text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      تاریخ
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      روز هفته
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      درآمد روز
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      جمع از ابتدای ماه
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d, i) => {
                    return (
                      <tr key={d.day} className={`border-t border-slate-100 ${d.isFriday ? 'bg-slate-50' : ''}`}>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">{d.label}</td>
                        <td className={`whitespace-nowrap px-3 py-2 ${d.isFriday ? 'text-rose-600' : 'text-slate-600'}`}>{d.weekday}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-profit-ink">{formatNumber(daily[i])}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-slate-700">{formatNumber(runningTotals[i])}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-800">
                    <td className="px-3 py-2.5" colSpan={2}>
                      جمع ماه
                    </td>
                    <td className="px-3 py-2.5 text-profit-ink">{formatNumber(record.monthlyProfit)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 'profit' | 'invest' }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2.5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`tabular mt-1 text-sm font-bold ${tone === 'profit' ? 'text-profit-ink' : tone === 'invest' ? 'text-blue-700' : 'text-slate-900'}`}>
        {value}
      </p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

import type { ReactNode } from 'react';
import type { Milestone, MilestoneKind } from '../lib/milestones';
import { IconDownload, IconGem, IconLayers, IconPlus, IconTrend, IconWallet } from './Icons';
import { formatDuration, formatNumber } from '../lib/format';

const STYLE: Record<MilestoneKind, { dot: string; icon: ReactNode }> = {
  firstProfitUnit: { dot: 'bg-profit', icon: <IconPlus /> },
  profitBeatsDeposit: { dot: 'bg-profit', icon: <IconTrend /> },
  unitsDoubled: { dot: 'bg-invest', icon: <IconLayers /> },
  depositsEnd: { dot: 'bg-slate-500', icon: <IconWallet /> },
  profitThreshold: { dot: 'bg-emerald-600', icon: <IconTrend /> },
  assetsThreshold: { dot: 'bg-blue-600', icon: <IconGem /> },
  payoutStart: { dot: 'bg-amber-600', icon: <IconDownload /> },
};

/** Milestones worth marking on the charts (thresholds stay in the list only). */
export const CHART_MILESTONES: MilestoneKind[] = ['firstProfitUnit', 'profitBeatsDeposit', 'unitsDoubled', 'payoutStart'];

export function Milestones({ items, dateOf }: { items: Milestone[]; dateOf: (month: number) => string }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="milestones-title" className="print-avoid-break print-shadow-none rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm sm:p-6">
      <h2 id="milestones-title" className="text-lg font-bold text-slate-900">
        نقاط عطف مسیر
      </h2>
      <p className="mt-0.5 text-sm text-slate-500">لحظه‌های مهم این برنامه سرمایه‌گذاری، به ترتیب زمان.</p>
      <ol className="mt-5 gap-x-8 md:columns-2">
        {items.map((m) => {
          const st = STYLE[m.kind];
          return (
            <li key={m.key} className="relative flex break-inside-avoid gap-3 pb-5 pr-1">
              <span
                aria-hidden
                className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-base text-white ring-4 ring-surface ${st.dot}`}
              >
                {st.icon}
              </span>
              <span aria-hidden className="absolute top-8 right-[1.2rem] bottom-0 w-px bg-slate-200" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{m.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{dateOf(m.month)}</span> · ماه {formatNumber(m.month)} · پس از{' '}
                  {formatDuration(m.month)}
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-500">{m.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

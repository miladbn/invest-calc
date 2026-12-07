import type { ReactNode } from 'react';
import type { InvestmentInputs, SimulationSummary } from '../lib/calculator';
import { formatCompactToman, formatNumber, formatDecimal } from '../lib/format';
import { toReal } from '../lib/inflation';
import { AnimatedNumber } from './AnimatedNumber';
import { IconGem, IconLayers, IconPiggy, IconPie, IconTrend, IconWallet } from './Icons';

interface Props {
  summary: SimulationSummary;
  inputs: InvestmentInputs;
  /** Yearly inflation; when > 0, end-of-period amounts also show their value in today's money. */
  inflationPercent?: number;
}

type Tone = 'invest' | 'profit' | 'neutral';

const toneStyles: Record<Tone, { icon: string; ring: string }> = {
  invest: { icon: 'bg-invest-soft text-invest', ring: 'before:bg-invest' },
  profit: { icon: 'bg-profit-soft text-profit', ring: 'before:bg-profit' },
  neutral: { icon: 'bg-slate-100 text-slate-700', ring: 'before:bg-slate-700' },
};

function ratio(a: bigint, b: bigint): string {
  if (b === 0n) return '—';
  const x = Number((a * 100n) / b) / 100;
  return x.toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

export function StatCards({ summary, inputs, inflationPercent = 0 }: Props) {
  const money = (v: bigint | number) => formatNumber(v);
  const real = (v: bigint, month = summary.months) => (inflationPercent > 0 ? toReal(v, month, inflationPercent) : undefined);
  return (
    <section aria-label="خلاصه نتایج" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        tone="invest"
        icon={<IconWallet />}
        title="کل سرمایه پرداخت‌شده از جیب شما"
        value={summary.totalContributed}
        format={money}
        unit="تومان"
        footer={
          [
            `${formatNumber(inputs.depositMonths)} ماه × ${formatDecimal(inputs.monthlyInvestmentMillion)} میلیون`,
            inputs.depositGrowthPercent === 100
              ? 'با دو برابر شدن هر سال'
              : inputs.depositGrowthPercent
                ? `با ${formatDecimal(inputs.depositGrowthPercent)}٪ افزایش سالانه`
                : '',
            summary.totalExtraContributed > 0n ? `+ ${formatCompactToman(summary.totalExtraContributed)} واریزی اضافه` : '',
          ]
            .filter(Boolean)
            .join(' ')
        }
      />
      <StatCard
        tone="invest"
        icon={<IconLayers />}
        title="تعداد کل واحدهای سرمایه‌گذاری"
        value={summary.totalUnits}
        format={money}
        unit="واحد"
        compact={false}
        footer={`${formatNumber(summary.unitsFromContributionTotal)} واحد از واریزی · ${formatNumber(summary.unitsFromProfitTotal)} واحد از محل سود`}
      />
      <StatCard
        tone="profit"
        icon={<IconGem />}
        title="ارزش کل واحدهای خریداری‌شده"
        value={summary.unitsValue}
        real={real(summary.unitsValue)}
        format={money}
        unit="تومان"
        footer={`${ratio(summary.unitsValue, summary.totalContributed)} برابر سرمایه پرداختی`}
      />
      <StatCard
        tone="profit"
        icon={<IconTrend />}
        title="سود ماهانه در پایان دوره"
        value={summary.finalMonthlyProfit}
        real={real(summary.finalMonthlyProfit, summary.months + 1)}
        format={money}
        unit="تومان در ماه"
        footer="درآمد ماهانه‌ای که واحدها از ماه بعد تولید می‌کنند"
        highlight
      />
      <StatCard
        tone="neutral"
        icon={<IconPiggy />}
        title="ذخیره سود باقی‌مانده"
        value={summary.profitReserve}
        format={money}
        unit="تومان"
        footer={
          <>
            کل سود تولیدشده در دوره: <span className="font-semibold text-profit-ink">{formatCompactToman(summary.totalProfitEarned)}</span>
            <br />
            باقی‌مانده واریزی (حساب جدا): {formatNumber(summary.contributionRemainder)} تومان
          </>
        }
      />
      <StatCard
        tone="neutral"
        icon={<IconPie />}
        title="مجموع دارایی مدل‌شده"
        value={summary.totalAssets}
        real={real(summary.totalAssets)}
        format={money}
        unit="تومان"
        footer="ارزش واحدها + ذخیره سود + باقی‌مانده واریزی"
      />
      {summary.totalPaidOut + summary.totalWithdrawn > 0n && (
        <StatCard
          tone="profit"
          icon={<IconWallet />}
          title="کل نقدینگی برداشت‌شده"
          value={summary.totalPaidOut + summary.totalWithdrawn}
          format={money}
          unit="تومان"
          footer={`سود پرداختی: ${formatCompactToman(summary.totalPaidOut)} · برداشت‌های یک‌باره: ${formatCompactToman(summary.totalWithdrawn)}${
            summary.unitsSoldTotal > 0n ? ` · ${formatNumber(summary.unitsSoldTotal)} واحد فروخته شد` : ''
          }`}
        />
      )}
    </section>
  );
}

interface CardProps {
  tone: Tone;
  icon: ReactNode;
  title: string;
  value: bigint;
  format: (v: bigint | number) => string;
  unit: string;
  footer: ReactNode;
  compact?: boolean;
  highlight?: boolean;
  /** Value in today's money (inflation-adjusted), if inflation is set. */
  real?: number;
}

function StatCard({ tone, icon, title, value, format, unit, footer, compact = true, highlight, real }: CardProps) {
  const t = toneStyles[tone];
  return (
    <article
      className={`print-avoid-break print-shadow-none relative overflow-hidden rounded-3xl border bg-surface p-5 shadow-sm before:absolute before:inset-y-5 before:right-0 before:w-1 before:rounded-l-full ${t.ring} ${
        highlight ? 'border-emerald-200 ring-1 ring-emerald-100' : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-medium leading-6 text-slate-600">{title}</h3>
        <span className={`grid size-10 shrink-0 place-items-center rounded-2xl text-xl ${t.icon}`}>{icon}</span>
      </div>
      <p className="tabular mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]">
        <AnimatedNumber value={value} format={format} />
        <span className="mr-1.5 text-sm font-medium text-slate-500">{unit}</span>
      </p>
      {compact && value >= 1_000_000n && (
        <p className={`mt-0.5 text-sm font-semibold ${tone === 'profit' ? 'text-profit-ink' : tone === 'invest' ? 'text-blue-700' : 'text-slate-700'}`}>
          ≈ {formatCompactToman(value)}
        </p>
      )}
      {real !== undefined && (
        <p className="mt-0.5 text-xs text-amber-700" title="با فرض نرخ تورم واردشده در تنظیمات پیشرفته">
          به ارزش امروز: ≈ {formatCompactToman(real)}
        </p>
      )}
      <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-6 text-slate-500">{footer}</p>
    </article>
  );
}

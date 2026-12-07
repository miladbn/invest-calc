import { useMemo, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthRecord } from '../lib/calculator';
import { deflator } from '../lib/inflation';
import { oneOf, usePersistentState } from '../hooks/usePersistentState';
import { useTheme } from '../hooks/useTheme';
import { formatAxis, formatCompact, formatNumber } from '../lib/format';

export type Granularity = 'monthly' | 'yearly';

/** Respect the OS "reduce motion" setting for chart draw-in animations. */
export const CHART_ANIMATE =
  typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Chart colours per theme (validated for colour-blind separation and contrast on each surface). */
const CHART_THEMES = {
  light: {
    invest: '#257de0',
    profit: '#008a17',
    grid: '#e7e7e7',
    axis: '#c2c2c2',
    tick: '#666666',
    series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  },
  dark: {
    invest: '#338ced',
    profit: '#0aac23',
    grid: '#2a3549',
    axis: '#475569',
    tick: '#9ca3af',
    series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  },
};
export type ChartColors = (typeof CHART_THEMES)['light'];
export const useChartColors = (): ChartColors => CHART_THEMES[useTheme()];

interface Point {
  period: number;
  label: string;
  totalUnits: number;
  monthlyProfit: number;
  cumulativeContribution: number;
  unitsValue: number;
}

/**
 * Chart points. With `inflationPercent` > 0 money values are shown in today's money:
 * end-of-month amounts are deflated, and paid-in money is the running sum of each deflated deposit.
 */
function buildPoints(records: MonthRecord[], granularity: Granularity, dateOf?: (month: number) => string, inflationPercent = 0): Point[] {
  let realPaid = 0;
  const all = records.map((r) => {
    const d = deflator(r.month, inflationPercent);
    realPaid += Number(r.contribution) * d;
    return { r, d, paid: inflationPercent ? realPaid : Number(r.cumulativeContribution) };
  });
  const source =
    granularity === 'monthly' ? all : all.filter(({ r }, i) => r.monthOfYear === 12 || i === all.length - 1);
  return source.map(({ r, d, paid }) => ({
    period: granularity === 'monthly' ? r.month : r.year,
    label:
      (granularity === 'monthly' ? `ماه ${formatNumber(r.month)} (سال ${formatNumber(r.year)})` : `پایان سال ${formatNumber(r.year)}`) +
      (dateOf ? ` · ${dateOf(r.month)}` : ''),
    totalUnits: Number(r.totalUnits),
    monthlyProfit: Number(r.monthlyProfit) * d,
    cumulativeContribution: paid,
    unitsValue: Number(r.unitsValue) * d,
  }));
}

interface Props {
  records: MonthRecord[];
  /** Calendar label for a simulation month. */
  dateOf?: (month: number) => string;
  /** Jalali year of a simulation month, for yearly axis ticks. */
  yearOf?: (month: number) => number;
  /** Yearly inflation; when > 0 a "today's money" view is offered. */
  inflationPercent?: number;
  /** Vertical markers (e.g. milestones) for the monthly-profit chart. */
  markers?: { key: string; month: number; label: string }[];
  granularity: Granularity;
  onGranularityChange: (g: Granularity) => void;
}

export function Charts({ records, granularity, onGranularityChange, dateOf, yearOf, inflationPercent = 0, markers = [] }: Props) {
  const CHART_COLORS = useChartColors();
  const [valueMode, setValueMode] = usePersistentState<'nominal' | 'real'>('chart-values', 'nominal', oneOf('nominal', 'real'));
  const [logScale, setLogScale] = usePersistentState('chart-log', false, (r) => (typeof r === 'boolean' ? r : null));
  const real = valueMode === 'real' && inflationPercent > 0;
  const data = useMemo(
    () => buildPoints(records, granularity, dateOf, real ? inflationPercent : 0),
    [records, granularity, dateOf, real, inflationPercent],
  );
  // Log scales cannot show zero; drop those points from the comparison chart.
  const compareData = useMemo(
    () =>
      logScale
        ? data.map((p) => ({ ...p, unitsValue: p.unitsValue > 0 ? p.unitsValue : null, cumulativeContribution: p.cumulativeContribution > 0 ? p.cumulativeContribution : null }))
        : data,
    [data, logScale],
  );
  const realNote = real ? ' — به ارزش امروز' : '';
  // Yearly view: label each year-end with its Jalali year when a start date is known
  const xTick = (v: number) =>
    granularity === 'yearly' && yearOf ? yearOf(v * 12).toLocaleString('fa-IR', { useGrouping: false }) : formatNumber(v);
  const xTitle = granularity === 'monthly' ? 'ماه' : 'سال';

  return (
    <section aria-labelledby="charts-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="charts-title" className="text-lg font-bold text-slate-900">
            نمودارهای تحلیلی
          </h2>
          <p className="text-sm text-slate-500">روند رشد واحدها، سود ماهانه و ارزش سرمایه در طول زمان</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {inflationPercent > 0 && (
            <SegmentedControl
              value={valueMode}
              onChange={setValueMode}
              options={[
                { value: 'nominal', label: 'مبلغ اسمی' },
                { value: 'real', label: 'به ارزش امروز' },
              ]}
            />
          )}
          <SegmentedControl
            value={granularity}
            onChange={onGranularityChange}
            options={[
              { value: 'yearly', label: 'سالانه' },
              { value: 'monthly', label: 'ماهانه' },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="رشد تعداد واحدها" subtitle="کل واحدهای تحت مالکیت در پایان هر دوره">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <Gradient id="g-units" color={CHART_COLORS.invest} />
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis {...xAxisProps(xTick, xTitle, CHART_COLORS)} />
            <YAxis {...yAxisProps((v) => formatCompact(v), CHART_COLORS)} />
            <Tooltip content={(p) => <ChartTooltip {...p} unit="واحد" />} cursor={{ stroke: CHART_COLORS.axis }} />
            <Area
              type="monotone"
              dataKey="totalUnits"
              name="کل واحدها"
              stroke={CHART_COLORS.invest}
              strokeWidth={2}
              fill="url(#g-units)"
              activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={CHART_ANIMATE}
            />
          </AreaChart>
        </ChartCard>

        <ChartCard title="رشد سود ماهانه" subtitle={(granularity === 'yearly' ? 'سود تولیدشده در آخرین ماه هر سال' : 'سود تولیدشده در هر ماه') + realNote}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <Gradient id="g-profit" color={CHART_COLORS.profit} />
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis {...xAxisProps(xTick, xTitle, CHART_COLORS)} />
            <YAxis {...yAxisProps(formatAxis, CHART_COLORS)} />
            <Tooltip content={(p) => <ChartTooltip {...p} unit="تومان" />} cursor={{ stroke: CHART_COLORS.axis }} />
            {markers.map((m, idx) => (
              <ReferenceLine
                key={m.key}
                x={granularity === 'monthly' ? m.month : Math.ceil(m.month / 12)}
                stroke={CHART_COLORS.axis}
                strokeDasharray="4 4"
                label={{ value: m.label, position: 'insideTopLeft', fontSize: 10, fill: CHART_COLORS.tick, dy: idx * 13 }}
              />
            ))}
            <Area
              type="monotone"
              dataKey="monthlyProfit"
              name="سود ماهانه"
              stroke={CHART_COLORS.profit}
              strokeWidth={2}
              fill="url(#g-profit)"
              activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={CHART_ANIMATE}
            />
          </AreaChart>
        </ChartCard>

        <ChartCard
          className="lg:col-span-2"
          title="سرمایه پرداختی در برابر ارزش واحدها"
          subtitle={'مقایسه مجموع پولی که از جیب پرداخت شده با ارزش کل واحدهای سرمایه‌گذاری' + realNote}
          tall
          action={
            <label className="no-print inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={logScale} onChange={(e) => setLogScale(e.target.checked)} className="size-4 accent-blue-600" />
              مقیاس لگاریتمی
            </label>
          }
        >
          <AreaChart data={compareData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <Gradient id="g-value" color={CHART_COLORS.profit} />
            <Gradient id="g-paid" color={CHART_COLORS.invest} strong />
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis {...xAxisProps(xTick, xTitle, CHART_COLORS)} />
            <YAxis {...yAxisProps(formatAxis, CHART_COLORS)} {...(logScale ? { scale: 'log' as const, domain: ['auto', 'auto'] as const, allowDataOverflow: true } : {})} />
            <Tooltip content={(p) => <ChartTooltip {...p} unit="تومان" />} cursor={{ stroke: CHART_COLORS.axis }} />
            <Legend
              verticalAlign="top"
              align="right"
              height={32}
              iconType="circle"
              iconSize={9}
              formatter={(v) => <span className="mx-1 text-xs text-slate-600">{v}</span>}
            />
            <Area
              type="monotone"
              dataKey="unitsValue"
              name="ارزش کل واحدها"
              stroke={CHART_COLORS.profit}
              strokeWidth={2}
              fill="url(#g-value)"
              activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={CHART_ANIMATE}
            />
            <Area
              type="monotone"
              dataKey="cumulativeContribution"
              name="مجموع سرمایه پرداختی"
              stroke={CHART_COLORS.invest}
              strokeWidth={2}
              fill="url(#g-paid)"
              activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={CHART_ANIMATE}
            />
          </AreaChart>
        </ChartCard>
      </div>
    </section>
  );
}

export function xAxisProps(tick: (v: number) => string, title: string, CHART_COLORS: ChartColors) {
  return {
    dataKey: 'period',
    tickFormatter: tick,
    stroke: CHART_COLORS.axis,
    tick: { fill: CHART_COLORS.tick, fontSize: 11 },
    tickLine: false,
    minTickGap: 18,
    label: { value: title, position: 'insideBottomRight' as const, offset: -2, fill: CHART_COLORS.tick, fontSize: 11 },
    height: 36,
  };
}

export function yAxisProps(tick: (v: number) => string, CHART_COLORS: ChartColors) {
  return {
    tickFormatter: tick,
    axisLine: false,
    tickLine: false,
    tick: { fill: CHART_COLORS.tick, fontSize: 11 },
    width: 78,
  };
}

function Gradient({ id, color, strong }: { id: string; color: string; strong?: boolean }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity={strong ? 0.35 : 0.22} />
        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
      </linearGradient>
    </defs>
  );
}

interface TooltipEntry {
  dataKey?: unknown;
  name?: unknown;
  value?: unknown;
  color?: string;
  payload?: unknown;
}

export function ChartTooltip({ active, payload, unit }: { active?: boolean; payload?: ReadonlyArray<TooltipEntry>; unit: string }) {
  if (!active || !payload?.length) return null;
  const label = (payload[0].payload as { label?: string }).label;
  return (
    <div dir="rtl" className="min-w-48 rounded-xl border border-slate-200 bg-surface/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur">
      <p className="mb-1.5 font-semibold text-slate-800">{label}</p>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="size-2.5 rounded-full" style={{ background: p.color }} />
            {String(p.name)}
          </span>
          <span className="tabular font-semibold text-slate-900">
            {formatNumber(Number(p.value))} <span className="font-normal text-slate-500">{unit}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  className = '',
  tall,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  tall?: boolean;
  action?: ReactNode;
}) {
  return (
    <figure className={`print-avoid-break print-shadow-none rounded-3xl border border-slate-200/80 bg-surface p-4 shadow-sm sm:p-5 ${className}`}>
      <figcaption className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <span>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </span>
        {action}
      </figcaption>
      <div dir="ltr" className={tall ? 'h-80' : 'h-64 sm:h-72'}>
        <ResponsiveContainer width="100%" height="100%">
          {children as React.ReactElement}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div role="radiogroup" className="no-print inline-flex rounded-xl bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
            value === o.value ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

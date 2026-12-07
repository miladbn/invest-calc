import { useMemo, useState } from 'react';
import { numberArray, oneOf, stringArray, usePersistentState } from '../hooks/usePersistentState';
import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { simulate, type InvestmentInputs, type SimulationSummary } from '../lib/calculator';
import { formatAxis, formatCompact, formatCompactToman, formatNumber, formatDecimal } from '../lib/format';
import type { SavedScenario } from '../lib/storage';
import { parseNumber, LIMITS } from '../lib/inputs';
import { CHART_ANIMATE, ChartCard, ChartTooltip, SegmentedControl, useChartColors, xAxisProps, yAxisProps } from './Charts';
import { IconPlus, IconTrash, IconUpload, IconX } from './Icons';

/** Up to 8 series: the categorical palette has 8 CVD-validated slots, used in fixed order. */
const MAX_COMPARE = 8;

type Metric = 'nextMonthlyProfit' | 'totalAssets' | 'totalUnits';
const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'nextMonthlyProfit', label: 'سود ماهانه', unit: 'تومان' },
  { value: 'totalAssets', label: 'کل دارایی', unit: 'تومان' },
  { value: 'totalUnits', label: 'تعداد واحد', unit: 'واحد' },
];

interface CompareItem {
  key: string;
  name: string;
  inputs: InvestmentInputs;
  color: string;
}

interface Props {
  current: InvestmentInputs;
  scenarios: SavedScenario[];
  onLoad: (s: SavedScenario) => void;
  onDelete: (id: string) => void;
}

export function Scenarios({ current, scenarios, onLoad, onDelete }: Props) {
  const CHART_COLORS = useChartColors();
  const [amounts, setAmounts] = usePersistentState<number[]>(
    'compare-amounts',
    [2, 3, 5, 10],
    numberArray(LIMITS.monthlyInvestmentMillion.min, LIMITS.monthlyInvestmentMillion.max, MAX_COMPARE),
  );
  const [newAmount, setNewAmount] = useState('');
  const [selected, setSelected] = usePersistentState<string[]>('compare-selected', [], stringArray);
  const [metric, setMetric] = usePersistentState<Metric>('compare-metric', 'nextMonthlyProfit', oneOf<Metric>('nextMonthlyProfit', 'totalAssets', 'totalUnits'));

  const validSelected = selected.filter((id) => scenarios.some((s) => s.id === id));

  const items: CompareItem[] = useMemo(() => {
    const list: Omit<CompareItem, 'color'>[] = [
      ...amounts.map((a) => ({
        key: `q-${a}`,
        name: `${formatDecimal(a)} میلیون ماهانه`,
        inputs: { ...current, monthlyInvestmentMillion: a, depositMonths: Math.min(current.depositMonths, current.totalYears * 12) },
      })),
      ...validSelected.map((id) => {
        const s = scenarios.find((x) => x.id === id)!;
        return { key: `s-${id}`, name: s.name, inputs: s.inputs };
      }),
    ].slice(0, MAX_COMPARE);
    return list.map((it, i) => ({ ...it, color: CHART_COLORS.series[i] }));
  }, [amounts, validSelected, scenarios, current, CHART_COLORS]);

  const results = useMemo(
    () => items.map((it) => ({ item: it, result: simulate(it.inputs) })),
    [items],
  );

  const chartData = useMemo(() => {
    const maxYears = Math.max(0, ...items.map((i) => i.inputs.totalYears));
    return Array.from({ length: maxYears }, (_, idx) => {
      const year = idx + 1;
      const row: Record<string, number | string> = { period: year, label: `پایان سال ${formatNumber(year)}` };
      for (const { item, result } of results) {
        const rec = result.records[year * 12 - 1];
        if (rec) row[item.key] = Number(rec[metric]);
      }
      return row;
    });
  }, [items, results, metric]);

  const slotsLeft = MAX_COMPARE - items.length;

  const addAmount = () => {
    const v = parseNumber(newAmount);
    if (!Number.isFinite(v) || v < LIMITS.monthlyInvestmentMillion.min || v > LIMITS.monthlyInvestmentMillion.max) return;
    if (!amounts.includes(v) && slotsLeft > 0) setAmounts([...amounts, v].sort((a, b) => a - b));
    setNewAmount('');
  };

  const toggleSaved = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : slotsLeft > 0 ? [...s, id] : s));

  const metricInfo = METRICS.find((m) => m.value === metric)!;

  return (
    <section aria-labelledby="scenarios-title" className="space-y-4">
      <div>
        <h2 id="scenarios-title" className="text-lg font-bold text-slate-900">
          سناریوها و مقایسه
        </h2>
        <p className="text-sm text-slate-500">
          چند مبلغ ماهانه یا سناریوی ذخیره‌شده را کنار هم مقایسه کنید (حداکثر {formatNumber(MAX_COMPARE)} مورد).
        </p>
      </div>

      <div className="no-print grid gap-4 lg:grid-cols-5">
        <div className="rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm lg:col-span-2">
          <h3 className="font-semibold text-slate-900">مقایسه مبالغ ماهانه</h3>
          <p className="mt-0.5 text-xs leading-6 text-slate-500">
            سایر پارامترها از تنظیمات فعلی گرفته می‌شوند ({formatNumber(current.depositMonths)} ماه واریز،{' '}
            {formatNumber(current.totalYears)} سال
            {!!current.extraDeposits?.length && `، همراه با ${formatNumber(current.extraDeposits.length)} واریزی اضافه`}).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {amounts.map((a) => {
              const color = items.find((i) => i.key === `q-${a}`)?.color;
              return (
                <span key={a} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 text-sm text-slate-700">
                  <span className="size-2.5 rounded-full" style={{ background: color ?? '#cbd5e1' }} />
                  {formatDecimal(a)} میلیون
                  <button
                    type="button"
                    onClick={() => setAmounts(amounts.filter((x) => x !== a))}
                    className="grid size-6 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    aria-label={`حذف ${a} میلیون`}
                  >
                    <IconX />
                  </button>
                </span>
              );
            })}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addAmount();
            }}
          >
            <input
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              placeholder="مثلاً ۷"
              aria-label="مبلغ ماهانه جدید (میلیون تومان)"
              className="h-9 w-28 rounded-lg border border-slate-200 px-3 text-left text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
            <button
              type="submit"
              disabled={slotsLeft <= 0}
              className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 text-sm font-medium text-ink-contrast hover:opacity-90 disabled:opacity-40"
            >
              <IconPlus /> افزودن
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm lg:col-span-3">
          <h3 className="font-semibold text-slate-900">سناریوهای ذخیره‌شده</h3>
          {scenarios.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-500">
              هنوز سناریویی ذخیره نکرده‌اید. از دکمه «ذخیره سناریو» در پنل تنظیمات استفاده کنید؛ سناریوها در مرورگر شما (LocalStorage) نگه
              داشته می‌شوند.
            </p>
          ) : (
            <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-auto">
              {scenarios.map((s) => {
                const checked = validSelected.includes(s.id);
                const color = items.find((i) => i.key === `s-${s.id}`)?.color;
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && slotsLeft <= 0}
                      onChange={() => toggleSaved(s.id)}
                      className="size-4 accent-blue-600"
                      aria-label={`مقایسه ${s.name}`}
                    />
                    {checked && <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatDecimal(s.inputs.monthlyInvestmentMillion)} میلیون × {formatNumber(s.inputs.depositMonths)} ماه ·{' '}
                        {formatNumber(s.inputs.totalYears)} سال · سود واحد {formatNumber(s.inputs.profitPerUnit)} · قیمت{' '}
                        {formatCompact(s.inputs.unitPrice)}
                        {!!s.inputs.extraDeposits?.length && ` · ${formatNumber(s.inputs.extraDeposits.length)} واریزی اضافه`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLoad(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <IconUpload /> بارگذاری
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(s.id)}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`حذف ${s.name}`}
                    >
                      <IconTrash />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <>
          <div className="no-print flex justify-end">
            <SegmentedControl value={metric} onChange={setMetric} options={METRICS} />
          </div>
          <ChartCard title={`مقایسه ${metricInfo.label} سناریوها`} subtitle="مقدار در پایان هر سال" tall>
            <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis {...xAxisProps((v) => formatNumber(v), 'سال', CHART_COLORS)} />
              <YAxis {...yAxisProps(metric === 'totalUnits' ? (v) => formatCompact(v) : formatAxis, CHART_COLORS)} />
              <Tooltip content={(p) => <ChartTooltip {...p} unit={metricInfo.unit} />} cursor={{ stroke: CHART_COLORS.axis }} />
              <Legend
                verticalAlign="top"
                align="right"
                height={36}
                iconType="circle"
                iconSize={9}
                formatter={(v) => <span className="mx-1 text-xs text-slate-600">{v}</span>}
              />
              {items.map((it) => (
                <Line
                  key={it.key}
                  type="monotone"
                  dataKey={it.key}
                  name={it.name}
                  stroke={it.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                  isAnimationActive={CHART_ANIMATE}
                />
              ))}
            </LineChart>
          </ChartCard>

          <div className="print-shadow-none overflow-x-auto rounded-3xl border border-slate-200/80 bg-surface shadow-sm">
            <table className="tabular w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  {['سناریو', 'ماهانه', 'واریز', 'مدت', 'کل پرداختی', 'کل واحدها', 'ارزش واحدها', 'سود ماهانه پایان دوره', 'کل دارایی', 'بازده'].map(
                    (h) => (
                      <th key={h} scope="col" className="px-3 py-3 text-right font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {results.map(({ item, result }) => (
                  <ComparisonRow key={item.key} item={item} summary={result.summary} />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function ComparisonRow({ item, summary }: { item: CompareItem; summary: SimulationSummary }) {
  const multiple = summary.totalContributed > 0n ? Number((summary.totalAssets * 100n) / summary.totalContributed) / 100 : 0;
  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/70">
      <td className="px-3 py-2.5 font-medium text-slate-900">
        <span className="flex items-center gap-2">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
          {item.name}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatDecimal(item.inputs.monthlyInvestmentMillion)} م</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatNumber(item.inputs.depositMonths)} ماه</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatNumber(item.inputs.totalYears)} سال</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-blue-700">{formatCompactToman(summary.totalContributed)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-800">{formatNumber(summary.totalUnits)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-800">{formatCompactToman(summary.unitsValue)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-profit-ink">{formatCompactToman(summary.finalMonthlyProfit)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-800">{formatCompactToman(summary.totalAssets)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-slate-800">{multiple.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}×</td>
    </tr>
  );
}

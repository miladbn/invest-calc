import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { millionToToman, simulate, type ExtraDeposit, type InvestmentInputs, type RecurringDeposit, type Withdrawal } from './lib/calculator';
import {
  advancedToDraft,
  DEFAULT_ADVANCED,
  DEFAULT_INPUTS,
  inputsToDraft,
  sanitizeAdvanced,
  validateAdvanced,
  validateDraft,
  type AdvancedDraft,
  type AdvancedKey,
  type AdvancedSettings as AdvancedValues,
  type InputDraft,
  type NumericInputKey,
} from './lib/inputs';
import { addMonths, currentJalaliMonth, isValidJalaliMonth, monthDate, type JalaliMonth } from './lib/jalali';
import { visibleColumns } from './lib/columns';
import { computeMilestones } from './lib/milestones';
import { CHART_MILESTONES, Milestones } from './components/Milestones';
import { GoalCalculator } from './components/GoalCalculator';
import { MonthDetail } from './components/MonthDetail';
import { formatNumber, formatToman, formatDecimal } from './lib/format';
import { exportCsv, exportExcel } from './lib/exporters';
import { loadCurrentInputs, loadScenarios, newId, saveCurrentInputs, saveScenarios, type SavedScenario } from './lib/storage';
import { SettingsPanel } from './components/SettingsPanel';
import { StatCards } from './components/StatCards';
import type { Granularity } from './components/Charts';
import { MonthlyTable } from './components/MonthlyTable';
// The chart library is large; load chart sections in their own chunk after first paint.
const Charts = lazy(() => import('./components/Charts').then((m) => ({ default: m.Charts })));
const Scenarios = lazy(() => import('./components/Scenarios').then((m) => ({ default: m.Scenarios })));
import { SaveDialog } from './components/SaveDialog';
import { CashFlows, type CashFlowsHandle } from './components/CashFlows';
import { AdvancedSettings } from './components/AdvancedSettings';
import { IconDownload, IconInfo, IconLink, IconMonitor, IconMoon, IconPrint, IconSun } from './components/Icons';
import { ThemeContext, useThemeController, type ThemePreference } from './hooks/useTheme';
import { BackupPanel } from './components/BackupPanel';
import { buildShareUrl, readShareHash } from './lib/share';
import { oneOf, usePersistentState } from './hooks/usePersistentState';

export default function App() {
  const { preference: themePref, setPreference: setThemePref, theme } = useThemeController();
  // A shared link (#s=...) takes precedence over what is saved in this browser.
  const [shared] = useState(() => readShareHash(window.location.hash));
  const [initial] = useState<InvestmentInputs>(() => shared?.inputs ?? loadCurrentInputs() ?? DEFAULT_INPUTS);
  const [draft, setDraft] = useState<InputDraft>(() => inputsToDraft(initial));
  /** The five core numeric settings (last valid values). */
  const [settings, setSettings] = useState<InvestmentInputs>(() => validateDraft(inputsToDraft(initial)).inputs ?? DEFAULT_INPUTS);
  const [extras, setExtras] = useState<ExtraDeposit[]>(() => initial.extraDeposits ?? []);
  const [recurring, setRecurring] = useState<RecurringDeposit[]>(() => initial.recurringDeposits ?? []);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>(() => initial.withdrawals ?? []);

  // Advanced settings: yearly changes and payout phase
  const [advancedDraft, setAdvancedDraft] = useState<AdvancedDraft>(() => advancedToDraft(sanitizeAdvanced(initial)));
  const advancedCheck = useMemo(() => validateAdvanced(advancedDraft, settings.totalYears * 12), [advancedDraft, settings.totalYears]);
  const lastAdvanced = useRef<AdvancedValues>(sanitizeAdvanced(initial));
  if (advancedCheck.value) lastAdvanced.current = advancedCheck.value;
  const advanced = advancedCheck.value ?? lastAdvanced.current;
  const [advancedOpen, setAdvancedOpen] = usePersistentState('advanced-open', false, (r) => (typeof r === 'boolean' ? r : null));

  // Display settings: calendar start and inflation
  const [startDate, setStartDate] = usePersistentState<JalaliMonth>('start-date', currentJalaliMonth(), (r) => (isValidJalaliMonth(r) ? r : null));
  const [inflationPercent, setInflationPercent] = usePersistentState<number>('inflation', 0, (r) =>
    typeof r === 'number' && r >= 0 && r <= 100 ? r : null,
  );

  const inputs = useMemo<InvestmentInputs>(() => {
    const out: InvestmentInputs = { ...settings };
    for (const key of Object.keys(advanced) as AdvancedKey[]) if (advanced[key]) out[key] = advanced[key];
    if (extras.length) out.extraDeposits = extras;
    if (recurring.length) out.recurringDeposits = recurring;
    if (withdrawals.length) out.withdrawals = withdrawals;
    return out;
  }, [settings, advanced, extras, recurring, withdrawals]);
  const cashFlowsRef = useRef<CashFlowsHandle>(null);
  const [granularity, setGranularity] = usePersistentState<Granularity>('granularity', 'yearly', oneOf('yearly', 'monthly'));
  const [scenarios, setScenarios] = useState<SavedScenario[]>(() => loadScenarios());
  const [saveOpen, setSaveOpen] = useState(false);
  const [detailMonth, setDetailMonth] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const { errors } = useMemo(() => validateDraft(draft), [draft]);
  const result = useMemo(() => simulate(inputs), [inputs]);
  const columns = useMemo(() => visibleColumns(inputs), [inputs]);
  const milestones = useMemo(() => computeMilestones(result.records, inputs), [result, inputs]);
  const chartMarkers = useMemo(
    () =>
      milestones
        .filter((m) => CHART_MILESTONES.includes(m.kind))
        .map((m) => ({ key: m.key, month: m.month, label: MARKER_LABELS[m.kind] ?? m.title })),
    [milestones],
  );
  const dateOf = useCallback((m: number) => monthDate(startDate, m), [startDate]);
  const yearOf = useCallback((m: number) => addMonths(startDate, m).year, [startDate]);
  const shortfalls = useMemo(
    () => new Map(result.records.filter((r) => r.withdrawalShortfall > 0n).map((r) => [r.month, r.withdrawalShortfall])),
    [result],
  );

  useEffect(() => saveCurrentInputs(inputs), [inputs]);

  // Apply the rest of a shared link once, then drop it from the address bar.
  useEffect(() => {
    if (!shared) return;
    if (shared.startDate) setStartDate(shared.startDate);
    setInflationPercent(shared.inflationPercent ?? 0);
    setToast('سناریوی لینک اشتراکی بارگذاری شد');
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  const handleShare = async () => {
    const url = buildShareUrl({ inputs, startDate, inflationPercent }, window.location.href);
    try {
      await navigator.clipboard.writeText(url);
      setToast('لینک این سناریو کپی شد');
    } catch {
      window.prompt('این لینک را کپی کنید:', url);
    }
  };
  useEffect(() => saveScenarios(scenarios), [scenarios]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const applyDraft = useCallback((next: InputDraft) => {
    setDraft(next);
    const v = validateDraft(next);
    if (v.inputs) setSettings(v.inputs);
  }, []);

  const handleChange = (key: NumericInputKey, value: string) => applyDraft({ ...draft, [key]: value });

  const handleReset = () => {
    applyDraft(inputsToDraft(DEFAULT_INPUTS));
    setAdvancedDraft(advancedToDraft(DEFAULT_ADVANCED));
    setToast('تنظیمات به مقادیر پیش‌فرض بازگشت');
  };

  const handleLoad = (s: SavedScenario) => {
    applyDraft(inputsToDraft(s.inputs));
    setAdvancedDraft(advancedToDraft(sanitizeAdvanced(s.inputs)));
    setExtras(s.inputs.extraDeposits ?? []);
    setRecurring(s.inputs.recurringDeposits ?? []);
    setWithdrawals(s.inputs.withdrawals ?? []);
    setToast(`سناریوی «${s.name}» بارگذاری شد`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = (name: string) => {
    setScenarios((list) => [{ id: newId(), name, inputs, createdAt: Date.now() }, ...list]);
    setSaveOpen(false);
    setToast(`سناریوی «${name}» ذخیره شد`);
  };

  const handleExcel = async () => {
    setExporting(true);
    try {
      await exportExcel(result.records, result.summary, inputs, dateOf);
    } catch (err) {
      console.error(err);
      setToast('خطا در ساخت فایل Excel');
    } finally {
      setExporting(false);
    }
  };

  const hasErrors = Object.keys(errors).length > 0 || !advancedCheck.value;
  const defaultScenarioName = `${formatDecimal(inputs.monthlyInvestmentMillion)} میلیون × ${formatNumber(inputs.depositMonths)} ماه — ${formatNumber(inputs.totalYears)} سال`;

  return (
    <ThemeContext.Provider value={theme}>
    <div className="min-h-screen">
      <header className="relative overflow-hidden border-b border-slate-200/70 bg-surface">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 dark:opacity-15 bg-[radial-gradient(60rem_20rem_at_85%_-20%,#dbeafe,transparent),radial-gradient(40rem_16rem_at_0%_0%,#dcfce7,transparent)]"
        />
        <div className="relative mx-auto flex max-w-7xl flex-col gap-5 px-4 py-7 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
          <div>
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-100">
              سود مرکب · سرمایه‌گذاری مجدد خودکار سودها
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">ماشین‌حساب هوشمند سرمایه‌گذاری و سود مرکب</h1>
            <p className="mt-2 text-base text-slate-600">برنامه‌ریزی سرمایه‌گذاری امروز، محاسبه درآمد فردا</p>
            <p className="no-print mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <span className="size-1.5 rounded-full bg-profit" aria-hidden />
              همه تغییرات شما به‌طور خودکار در همین مرورگر ذخیره می‌شود
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <ToolbarButton onClick={handleExcel} disabled={exporting}>
              <IconDownload /> {exporting ? 'در حال ساخت…' : 'خروجی Excel'}
            </ToolbarButton>
            <ToolbarButton onClick={() => exportCsv(result.records, inputs, dateOf)}>
              <IconDownload /> خروجی CSV
            </ToolbarButton>
            <ToolbarButton onClick={() => window.print()}>
              <IconPrint /> چاپ گزارش
            </ToolbarButton>
            <ToolbarButton onClick={handleShare}>
              <IconLink /> لینک اشتراکی
            </ToolbarButton>
            <ThemeToggle value={themePref} onChange={setThemePref} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        <SettingsPanel
          draft={draft}
          errors={errors}
          inputs={inputs}
          onChange={handleChange}
          onReset={handleReset}
          onSave={() => setSaveOpen(true)}
        />

        <AdvancedSettings
          draft={advancedDraft}
          errors={advancedCheck.errors}
          onChange={(key, value) => setAdvancedDraft((d) => ({ ...d, [key]: value }))}
          totalMonths={settings.totalYears * 12}
          startDate={startDate}
          onStartDate={setStartDate}
          inflationPercent={inflationPercent}
          onInflation={setInflationPercent}
          open={advancedOpen}
          onToggle={setAdvancedOpen}
          monthlyInvestmentMillion={settings.monthlyInvestmentMillion}
          depositMonths={settings.depositMonths}
        />

        <CashFlows
          ref={cashFlowsRef}
          totalMonths={inputs.totalYears * 12}
          startDate={startDate}
          extras={extras}
          recurring={recurring}
          withdrawals={withdrawals}
          shortfalls={shortfalls}
          onExtrasChange={setExtras}
          onRecurringChange={setRecurring}
          onWithdrawalsChange={setWithdrawals}
          newId={newId}
          onNotify={setToast}
        />

        <PrintInputs inputs={inputs} startDate={startDate} inflationPercent={inflationPercent} />

        {hasErrors && (
          <div role="status" className="no-print -mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            برخی ورودی‌ها نامعتبر هستند؛ نتایج زیر بر اساس آخرین مقادیر معتبر نمایش داده می‌شوند.
          </div>
        )}

        <StatCards summary={result.summary} inputs={inputs} inflationPercent={inflationPercent} />

        <Suspense fallback={<SectionSkeleton title="نمودارهای تحلیلی" height="h-[52rem] lg:h-[46rem]" />}>
        <Charts records={result.records} granularity={granularity} onGranularityChange={setGranularity} dateOf={dateOf} yearOf={yearOf} inflationPercent={inflationPercent} markers={chartMarkers} />
        </Suspense>

        <Milestones items={milestones} dateOf={dateOf} />

        <GoalCalculator
          inputs={inputs}
          inflationPercent={inflationPercent}
          dateOf={dateOf}
          onApplyDeposit={(v) => {
            handleChange('monthlyInvestmentMillion', String(v));
            setToast(`واریز ماهانه روی ${formatDecimal(v)} میلیون تومان تنظیم شد`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <MonthlyTable
          records={result.records}
          depositMonths={inputs.depositMonths}
          columns={columns}
          dateOf={dateOf}
          onSelectMonth={setDetailMonth}
          onAddExtra={(month) => cashFlowsRef.current?.startForMonth(month)}
        />

        <Suspense fallback={<SectionSkeleton title="سناریوها و مقایسه" height="h-[40rem]" />}>
        <Scenarios
          current={inputs}
          scenarios={scenarios}
          onLoad={handleLoad}
          onDelete={(id) => setScenarios((list) => list.filter((s) => s.id !== id))}
        />
        </Suspense>

        <BackupPanel onNotify={setToast} />

        <Disclaimer />
      </main>

      <footer className="no-print border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        همه محاسبات در مرورگر شما انجام می‌شود و هیچ داده‌ای به سرور ارسال نمی‌شود.
      </footer>

      <MonthDetail
        month={detailMonth !== null && detailMonth <= result.records.length ? detailMonth : null}
        records={result.records}
        startDate={startDate}
        onNavigate={setDetailMonth}
        onClose={() => setDetailMonth(null)}
      />

      <SaveDialog open={saveOpen} defaultName={defaultScenarioName} onClose={() => setSaveOpen(false)} onSave={handleSave} />

      <div
        aria-live="polite"
        className={`no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-ink px-4 py-2.5 text-sm text-ink-contrast shadow-lg transition-all duration-300 ${
          toast ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        {toast}
      </div>
    </div>
    </ThemeContext.Provider>
  );
}

const MARKER_LABELS: Record<string, string> = {
  firstProfitUnit: 'اولین واحد از سود',
  profitBeatsDeposit: 'سود > واریز',
  unitsDoubled: 'دو برابر شدن واحدها',
  payoutStart: 'شروع برداشت',
};

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'روشن', icon: <IconSun /> },
  { value: 'dark', label: 'تیره', icon: <IconMoon /> },
  { value: 'system', label: 'مطابق سیستم', icon: <IconMonitor /> },
];

function ThemeToggle({ value, onChange }: { value: ThemePreference; onChange: (v: ThemePreference) => void }) {
  return (
    <div role="radiogroup" aria-label="حالت نمایش" className="inline-flex rounded-xl border border-slate-200 bg-surface/80 p-0.5 shadow-sm">
      {THEME_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.value)}
          className={`grid size-8 place-items-center rounded-lg text-base transition ${
            value === o.value ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

/** Placeholder with the section's approximate height while its code loads (avoids layout jumps). */
function SectionSkeleton({ title, height }: { title: string; height: string }) {
  return (
    <section aria-busy="true" className={`rounded-3xl border border-slate-200/80 bg-surface p-6 ${height}`}>
      <p className="text-lg font-bold text-slate-900">{title}</p>
      <div className="mt-6 h-[80%] animate-pulse rounded-2xl bg-slate-100" />
    </section>
  );
}

function ToolbarButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface/80 px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm backdrop-blur transition hover:bg-surface hover:text-slate-900 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function PrintInputs({ inputs, startDate, inflationPercent }: { inputs: InvestmentInputs; startDate: JalaliMonth; inflationPercent: number }) {
  const extras = [
    inputs.depositGrowthPercent ? `افزایش سالانه واریز: ${formatDecimal(inputs.depositGrowthPercent)}٪` : '',
    inputs.unitPriceGrowthPercent ? `تغییر سالانه قیمت واحد: ${formatDecimal(inputs.unitPriceGrowthPercent)}٪` : '',
    inputs.profitGrowthPercent ? `تغییر سالانه سود واحد: ${formatDecimal(inputs.profitGrowthPercent)}٪` : '',
    inputs.payoutFromMonth ? `برداشت ماهانه سود از ماه ${formatNumber(inputs.payoutFromMonth)}` : '',
    inflationPercent ? `نرخ تورم فرضی: ${formatDecimal(inflationPercent)}٪` : '',
    inputs.extraDeposits?.length ? `${formatNumber(inputs.extraDeposits.length)} واریز یک‌باره` : '',
    inputs.recurringDeposits?.length ? `${formatNumber(inputs.recurringDeposits.length)} واریز دوره‌ای` : '',
    inputs.withdrawals?.length ? `${formatNumber(inputs.withdrawals.length)} برداشت` : '',
  ].filter(Boolean);
  return (
    <div className="print-only rounded-2xl border border-slate-300 p-4 text-sm">
      <p className="mb-2 font-bold">پارامترهای محاسبه — تاریخ گزارش: {new Date().toLocaleDateString('fa-IR')}</p>
      <p>
        مبلغ ماهانه: {formatToman(millionToToman(inputs.monthlyInvestmentMillion))} · ماه‌های واریز: {formatNumber(inputs.depositMonths)} · مدت
        کل: {formatNumber(inputs.totalYears)} سال (از {monthDate(startDate, 1)} تا {monthDate(startDate, inputs.totalYears * 12)}) · سود ماهانه
        هر واحد: {formatToman(inputs.profitPerUnit)} · قیمت هر واحد: {formatToman(inputs.unitPrice)}
      </p>
      {extras.length > 0 && <p className="mt-1">{extras.join(' · ')}</p>}
    </div>
  );
}

function Disclaimer() {
  return (
    <section aria-labelledby="disclaimer-title" className="print-avoid-break rounded-3xl border border-amber-200/80 bg-amber-50/60 p-5 sm:p-6">
      <h2 id="disclaimer-title" className="flex items-center gap-2 font-bold text-amber-900">
        <IconInfo className="text-xl" /> توضیحات و سلب مسئولیت
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pr-5 text-sm leading-7 text-amber-900/90">
        <li>
          این نتایج بر اساس <strong>ثابت ماندن نرخ سود و قیمت واحد</strong> (یا تغییرات سالانه‌ای که در تنظیمات پیشرفته تعیین کرده‌اید) محاسبه
          شده‌اند و <strong>تضمین سود واقعی نیستند</strong>.
        </li>
        <li>هر واحد پس از خرید از محل واریزی، در همان ماه سود تولید می‌کند؛ واحدهایی که در پایان ماه از محل سود خریداری می‌شوند از ماه بعد سودده هستند.</li>
        <li>باقی‌مانده واریزی و ذخیره سود دو حساب جدا هستند و هیچ‌کدام حذف نمی‌شوند؛ مانده هر دو به ماه بعد منتقل می‌شود.</li>
        <li>
          مقادیر «به ارزش امروز» فقط تخمینی بر اساس نرخ تورمی است که وارد کرده‌اید. کارمزد، مالیات و نوسان‌های بازار در این مدل لحاظ نشده‌اند.
          پیش از هر تصمیم مالی با مشاور مالی مشورت کنید.
        </li>
      </ul>
    </section>
  );
}

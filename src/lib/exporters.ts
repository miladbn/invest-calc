import { millionToToman, type InvestmentInputs, type MonthRecord, type SimulationSummary } from './calculator';
import { cellValue, visibleColumns, type ColumnDef } from './columns';

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileStamp(inputs: InvestmentInputs) {
  return `investment-${inputs.monthlyInvestmentMillion}M-${inputs.depositMonths}m-${inputs.totalYears}y`;
}

function csvEscape(value: string) {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Builds the CSV text (exported for tests / reuse). A date column is added after the month when `dateOf` is given. */
export function buildCsv(records: MonthRecord[], columns: ColumnDef[], dateOf?: (month: number) => string): string {
  const header = columns.map((c) => csvEscape(c.label));
  if (dateOf) header.splice(1, 0, 'تاریخ');
  const lines = [header.join(',')];
  for (const r of records) {
    const cells = columns.map((c) => cellValue(r, c.key).toString());
    if (dateOf) cells.splice(1, 0, csvEscape(dateOf(r.month)));
    lines.push(cells.join(','));
  }
  return lines.join('\r\n');
}

export function exportCsv(records: MonthRecord[], inputs: InvestmentInputs, dateOf?: (month: number) => string) {
  // BOM so Excel detects UTF-8 and shows Persian headers correctly
  const blob = new Blob([String.fromCharCode(0xfeff), buildCsv(records, visibleColumns(inputs), dateOf)], { type: 'text/csv;charset=utf-8' });
  download(blob, `${fileStamp(inputs)}.csv`);
}

function toCell(v: bigint | number): number | string {
  if (typeof v === 'number') return v;
  return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString();
}

/** Builds the .xlsx file contents (exported for tests / reuse). */
export async function buildWorkbook(
  records: MonthRecord[],
  summary: SimulationSummary,
  inputs: InvestmentInputs,
  dateOf?: (month: number) => string,
): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ماشین‌حساب سرمایه‌گذاری';
  wb.created = new Date();

  const headerFill = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF1E40AF' } };
  const headerFont = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Vazirmatn' };

  // Monthly table
  const ws = wb.addWorksheet('جدول ماهانه', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });
  const columns = visibleColumns(inputs);
  const sheetColumns = columns.map((c) => ({
    header: c.label,
    key: c.key as string,
    width: c.kind === 'index' ? 8 : c.kind === 'units' ? 16 : 20,
    style: { numFmt: '#,##0', font: { name: 'Vazirmatn' } },
  }));
  if (dateOf) sheetColumns.splice(1, 0, { header: 'تاریخ', key: 'date', width: 14, style: { numFmt: '@', font: { name: 'Vazirmatn' } } });
  ws.columns = sheetColumns;
  const header = ws.getRow(1);
  header.font = headerFont;
  header.fill = headerFill;
  header.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  header.height = 34;
  for (const r of records) {
    const row: Record<string, number | string> = {};
    for (const c of columns) row[c.key] = toCell(cellValue(r, c.key));
    if (dateOf) row.date = dateOf(r.month);
    const added = ws.addRow(row);
    if (r.monthOfYear === 12) added.border = { bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
  }
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheetColumns.length } };

  // Summary sheet
  const ss = wb.addWorksheet('خلاصه', { views: [{ rightToLeft: true }] });
  ss.columns = [
    { header: 'عنوان', key: 'k', width: 42 },
    { header: 'مقدار', key: 'v', width: 26, style: { numFmt: '#,##0' } },
    { header: 'واحد', key: 'u', width: 12 },
  ];
  ss.getRow(1).font = headerFont;
  ss.getRow(1).fill = headerFill;
  const rows: ([string, bigint | number, string] | null)[] = [
    ['مبلغ سرمایه‌گذاری ماهانه', millionToToman(inputs.monthlyInvestmentMillion), 'تومان'],
    ['تعداد ماه‌های واریز', inputs.depositMonths, 'ماه'],
    ['مدت کل سرمایه‌گذاری', inputs.totalYears, 'سال'],
    ['سود ماهانه هر واحد', inputs.profitPerUnit, 'تومان'],
    ['قیمت هر واحد', inputs.unitPrice, 'تومان'],
    null,
    ['تعداد واریزی‌های اضافه', inputs.extraDeposits?.length ?? 0, 'مورد'],
    null,
    ['کل سرمایه پرداخت‌شده', summary.totalContributed, 'تومان'],
    ['  از این مبلغ، واریزی‌های اضافه', summary.totalExtraContributed, 'تومان'],
    ['تعداد کل واحدها', summary.totalUnits, 'واحد'],
    ['واحدهای خریداری‌شده از واریزی', summary.unitsFromContributionTotal, 'واحد'],
    ['واحدهای خریداری‌شده از سود', summary.unitsFromProfitTotal, 'واحد'],
    ['ارزش کل واحدها', summary.unitsValue, 'تومان'],
    ['سود ماهانه در پایان دوره', summary.finalMonthlyProfit, 'تومان'],
    ['ذخیره سود باقی‌مانده', summary.profitReserve, 'تومان'],
    ['باقی‌مانده واریزی', summary.contributionRemainder, 'تومان'],
    ['مجموع سود تولیدشده در کل دوره', summary.totalProfitEarned, 'تومان'],
    ['مجموع دارایی مدل‌شده', summary.totalAssets, 'تومان'],
  ];
  for (const row of rows) {
    if (!row) ss.addRow({});
    else ss.addRow({ k: row[0], v: toCell(row[1]), u: row[2] });
  }
  ss.addRow({});
  ss.addRow({ k: 'این نتایج با فرض ثابت ماندن نرخ سود و قیمت واحد محاسبه شده‌اند و تضمین سود واقعی نیستند.' });

  if (inputs.extraDeposits?.length) {
    const xs = wb.addWorksheet('واریزی‌های اضافه', { views: [{ rightToLeft: true }] });
    xs.columns = [
      { header: 'ماه', key: 'm', width: 10 },
      { header: 'سال', key: 'y', width: 10 },
      { header: 'مبلغ (تومان)', key: 'a', width: 22, style: { numFmt: '#,##0' } },
    ];
    xs.getRow(1).font = headerFont;
    xs.getRow(1).fill = headerFill;
    for (const e of [...inputs.extraDeposits].sort((a, b) => a.month - b.month))
      xs.addRow({ m: e.month, y: Math.ceil(e.month / 12), a: toCell(millionToToman(e.amountMillion)) });
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function exportExcel(
  records: MonthRecord[],
  summary: SimulationSummary,
  inputs: InvestmentInputs,
  dateOf?: (month: number) => string,
) {
  const buffer = await buildWorkbook(records, summary, inputs, dateOf);
  download(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${fileStamp(inputs)}.xlsx`,
  );
}

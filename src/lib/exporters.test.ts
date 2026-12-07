import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { simulate } from './calculator';
import { DEFAULT_INPUTS } from './inputs';
import { buildCsv, buildWorkbook } from './exporters';
import { COLUMNS, visibleColumns } from './columns';

const { records, summary } = simulate(DEFAULT_INPUTS);

describe('exports', () => {
  it('CSV has a header plus one line per month with exact values', () => {
    const lines = buildCsv(records, COLUMNS).split('\r\n');
    expect(lines).toHaveLength(361);
    expect(lines[0].split(',')).toHaveLength(COLUMNS.length);
    const last = lines[360].split(',');
    expect(last[0]).toBe('360');
    expect(last[2]).toBe('0'); // no deposit after month 30
    expect(last[3]).toBe('0'); // no extra deposit
    expect(last[9]).toBe('743808'); // profit reserve
    expect(last[10]).toBe('18130'); // total units
    expect(last[11]).toBe('302154580'); // next month's profit
  });

  it('Excel workbook has the monthly sheet and a summary sheet', async () => {
    const buf = await buildWorkbook(records, summary, DEFAULT_INPUTS);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.getWorksheet('جدول ماهانه')!;
    expect(ws.rowCount).toBe(361);
    expect(ws.getRow(1).getCell(1).value).toBe('ماه');
    expect(ws.getRow(361).getCell(11).value).toBe(18130);
    expect(ws.getRow(361).getCell(12).value).toBe(302154580);
    expect(wb.getWorksheet('خلاصه')).toBeTruthy();
  });

  it('Excel includes an extra-deposits sheet and the extra column when extras exist', async () => {
    const inputs = { ...DEFAULT_INPUTS, extraDeposits: [{ id: 'a', month: 2, amountMillion: 2 }] };
    const sim = simulate(inputs);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildWorkbook(sim.records, sim.summary, inputs));
    const xs = wb.getWorksheet('واریزی‌های اضافه')!;
    expect(xs.getRow(2).getCell(1).value).toBe(2);
    expect(xs.getRow(2).getCell(3).value).toBe(2_000_000);
    expect(wb.getWorksheet('جدول ماهانه')!.getRow(3).getCell(4).value).toBe(2_000_000);
  });

  it('adds a date column and the optional columns that are in use', async () => {
    const inputs = { ...DEFAULT_INPUTS, withdrawals: [{ id: 'w', month: 100, amountMillion: 5 }] };
    const sim = simulate(inputs);
    const cols = visibleColumns(inputs);
    expect(cols.map((c) => c.key)).toEqual(expect.arrayContaining(['withdrawal', 'unitsSold']));
    expect(visibleColumns(DEFAULT_INPUTS)).toEqual(COLUMNS);
    const lines = buildCsv(sim.records, cols, (m) => `M${m}`).split('\r\n');
    expect(lines[0].split(',')[1]).toBe('تاریخ');
    expect(lines[100].split(',')[1]).toBe('M100');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildWorkbook(sim.records, sim.summary, inputs, (m) => `M${m}`));
    const ws = wb.getWorksheet('جدول ماهانه')!;
    expect(ws.getRow(1).getCell(2).value).toBe('تاریخ');
    expect(ws.getRow(101).getCell(2).value).toBe('M100');
    expect(ws.columnCount).toBe(cols.length + 1);
  });
});

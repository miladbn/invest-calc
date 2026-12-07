import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { simulate } from './calculator';
import { DEFAULT_INPUTS } from './inputs';
import { buildCsv, buildWorkbook } from './exporters';
import { COLUMNS } from './columns';

const { records, summary } = simulate(DEFAULT_INPUTS);

describe('exports', () => {
  it('CSV has a header plus one line per month with exact values', () => {
    const lines = buildCsv(records).split('\r\n');
    expect(lines).toHaveLength(361);
    expect(lines[0].split(',')).toHaveLength(COLUMNS.length);
    const last = lines[360].split(',');
    expect(last[0]).toBe('360');
    expect(last[2]).toBe('0'); // no deposit after month 30
    expect(last[8]).toBe('743808'); // profit reserve
    expect(last[9]).toBe('18130'); // total units
    expect(last[10]).toBe('302154580'); // next month's profit
  });

  it('Excel workbook has the monthly sheet and a summary sheet', async () => {
    const buf = await buildWorkbook(records, summary, DEFAULT_INPUTS);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.getWorksheet('جدول ماهانه')!;
    expect(ws.rowCount).toBe(361);
    expect(ws.getRow(1).getCell(1).value).toBe('ماه');
    expect(ws.getRow(361).getCell(10).value).toBe(18130);
    expect(ws.getRow(361).getCell(11).value).toBe(302154580);
    expect(wb.getWorksheet('خلاصه')).toBeTruthy();
  });
});

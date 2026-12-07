import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS } from './inputs';
import { buildShareUrl, decodeShare, encodeShare, readShareHash } from './share';
import { buildBackup, restoreBackup, type KeyValueStore } from './backup';

describe('share links', () => {
  const state = {
    inputs: {
      ...DEFAULT_INPUTS,
      monthlyInvestmentMillion: 3.5,
      depositGrowthPercent: 10,
      payoutFromMonth: 300,
      extraDeposits: [{ id: 'x1', month: 2, amountMillion: 2 }],
      recurringDeposits: [{ id: 'r1', amountMillion: 10, startMonth: 12, intervalMonths: 12 }],
      withdrawals: [{ id: 'w1', month: 100, amountMillion: 5 }],
    },
    startDate: { year: 1405, month: 9 },
    inflationPercent: 30,
  };

  it('round-trips the full state (ids are regenerated)', () => {
    const out = decodeShare(encodeShare(state))!;
    const noIds = <T extends { id: string }>(l?: T[]) => l?.map(({ id: _id, ...r }) => r);
    expect({ ...out.inputs, extraDeposits: noIds(out.inputs.extraDeposits), recurringDeposits: noIds(out.inputs.recurringDeposits), withdrawals: noIds(out.inputs.withdrawals) }).toEqual({
      ...state.inputs,
      extraDeposits: noIds(state.inputs.extraDeposits),
      recurringDeposits: noIds(state.inputs.recurringDeposits),
      withdrawals: noIds(state.inputs.withdrawals),
    });
    expect(out.inputs.extraDeposits?.[0].id).toBeTruthy();
    expect(out.startDate).toEqual(state.startDate);
    expect(out.inflationPercent).toBe(30);
  });

  it('builds a URL-safe link and reads it back', () => {
    const url = buildShareUrl({ inputs: DEFAULT_INPUTS }, 'https://example.com/calc/#old');
    expect(url).toMatch(/^https:\/\/example\.com\/calc\/#s=[A-Za-z0-9_-]+$/);
    expect(readShareHash(new URL(url).hash)?.inputs).toEqual(DEFAULT_INPUTS);
  });

  it('rejects malformed or invalid links', () => {
    expect(readShareHash('#s=@@@')).toBeNull();
    expect(readShareHash('#other=1')).toBeNull();
    expect(decodeShare('bm90IGpzb24')).toBeNull(); // "not json"
    expect(decodeShare(btoa(JSON.stringify({ v: 1, i: { ...DEFAULT_INPUTS, totalYears: 99 } })))).toBeNull();
  });
});

function fakeStore(initial: Record<string, string> = {}): KeyValueStore & { dump: () => Record<string, string> } {
  const m = new Map(Object.entries(initial));
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

describe('backup and restore', () => {
  it('exports only this app\'s keys and restores them', () => {
    const src = fakeStore({
      'investment-calc:scenarios:v1': JSON.stringify([{ id: 'a' }]),
      'investment-calc:ui:granularity': JSON.stringify('monthly'),
      'other-app': 'x',
    });
    const backup = buildBackup(src, new Date('2026-12-07T00:00:00Z'));
    expect(Object.keys(backup.data)).toHaveLength(2);

    const dst = fakeStore({ 'investment-calc:old': '1', 'other-app': 'keep' });
    expect(restoreBackup(dst, JSON.stringify(backup))).toEqual({ ok: true, keys: 2 });
    expect(dst.dump()).toEqual({
      'other-app': 'keep',
      'investment-calc:scenarios:v1': JSON.stringify([{ id: 'a' }]),
      'investment-calc:ui:granularity': JSON.stringify('monthly'),
    });
  });

  it('refuses invalid files without touching storage', () => {
    const dst = fakeStore({ 'investment-calc:x': '1' });
    expect(restoreBackup(dst, 'not json').ok).toBe(false);
    expect(restoreBackup(dst, JSON.stringify({ app: 'other', version: 1, data: {} })).ok).toBe(false);
    expect(restoreBackup(dst, JSON.stringify({ app: 'investment-calc-backup', version: 1, data: { 'evil:key': 1 } })).ok).toBe(false);
    expect(dst.dump()).toEqual({ 'investment-calc:x': '1' });
  });
});

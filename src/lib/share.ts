import type { InvestmentInputs } from './calculator';
import { sanitizeInputs } from './inputs';
import { isValidJalaliMonth, type JalaliMonth } from './jalali';

/** Everything needed to reproduce a calculation on another device. */
export interface SharedState {
  inputs: InvestmentInputs;
  startDate?: JalaliMonth;
  inflationPercent?: number;
}

const PARAM = 's';

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** Compact, URL-safe encoding. List item ids are dropped and regenerated on decode. */
export function encodeShare(state: SharedState): string {
  const strip = <T extends { id: string }>(list?: T[]) => list?.map(({ id: _id, ...rest }) => rest);
  const { extraDeposits, recurringDeposits, withdrawals, ...rest } = state.inputs;
  const payload = {
    v: 1,
    i: {
      ...rest,
      ...(extraDeposits?.length ? { extraDeposits: strip(extraDeposits) } : {}),
      ...(recurringDeposits?.length ? { recurringDeposits: strip(recurringDeposits) } : {}),
      ...(withdrawals?.length ? { withdrawals: strip(withdrawals) } : {}),
    },
    ...(state.startDate ? { d: state.startDate } : {}),
    ...(state.inflationPercent ? { f: state.inflationPercent } : {}),
  };
  return toBase64Url(JSON.stringify(payload));
}

/** Decodes and fully validates; returns null for anything malformed. */
export function decodeShare(encoded: string): SharedState | null {
  try {
    const payload = JSON.parse(fromBase64Url(encoded));
    if (!payload || payload.v !== 1) return null;
    const inputs = sanitizeInputs(payload.i);
    if (!inputs) return null;
    const state: SharedState = { inputs };
    if (isValidJalaliMonth(payload.d)) state.startDate = payload.d;
    if (typeof payload.f === 'number' && payload.f > 0 && payload.f <= 100) state.inflationPercent = payload.f;
    return state;
  } catch {
    return null;
  }
}

export function buildShareUrl(state: SharedState, base: string): string {
  return `${base.split('#')[0]}#${PARAM}=${encodeShare(state)}`;
}

/** Reads a shared state from a location hash like "#s=...". */
export function readShareHash(hash: string): SharedState | null {
  const match = /^#?s=([A-Za-z0-9_-]+)$/.exec(hash);
  return match ? decodeShare(match[1]) : null;
}

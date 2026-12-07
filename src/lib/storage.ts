import type { InvestmentInputs } from './calculator';
import { sanitizeInputs } from './inputs';

export interface SavedScenario {
  id: string;
  name: string;
  inputs: InvestmentInputs;
  createdAt: number;
}

const SCENARIOS_KEY = 'investment-calc:scenarios:v1';
const CURRENT_KEY = 'investment-calc:current:v1';

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

export function loadScenarios(): SavedScenario[] {
  const data = read(SCENARIOS_KEY);
  if (!Array.isArray(data)) return [];
  const out: SavedScenario[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const inputs = sanitizeInputs(item.inputs);
    if (!inputs || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
    out.push({ id: item.id, name: item.name, inputs, createdAt: Number(item.createdAt) || Date.now() });
  }
  return out;
}

export function saveScenarios(list: SavedScenario[]) {
  write(SCENARIOS_KEY, list);
}

export function loadCurrentInputs(): InvestmentInputs | null {
  return sanitizeInputs(read(CURRENT_KEY));
}

export function saveCurrentInputs(inputs: InvestmentInputs) {
  write(CURRENT_KEY, inputs);
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Backup / restore of everything the app keeps in LocalStorage. */

export const STORAGE_PREFIX = 'investment-calc:';
const APP_TAG = 'investment-calc-backup';

/** Minimal Storage interface so tests can pass a fake. */
export interface KeyValueStore {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BackupFile {
  app: typeof APP_TAG;
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
}

export function buildBackup(store: KeyValueStore, now = new Date()): BackupFile {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
    try {
      data[key] = JSON.parse(store.getItem(key) ?? 'null');
    } catch {
      /* skip unreadable entries */
    }
  }
  return { app: APP_TAG, version: 1, exportedAt: now.toISOString(), data };
}

export type RestoreResult = { ok: true; keys: number } | { ok: false; error: string };

/**
 * Validates a backup file and replaces the app's stored data with it.
 * Values are sanitised again by each loader when the app reads them.
 */
export function restoreBackup(store: KeyValueStore, text: string): RestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'فایل JSON معتبر نیست' };
  }
  const file = parsed as Partial<BackupFile>;
  if (!file || file.app !== APP_TAG || file.version !== 1 || !file.data || typeof file.data !== 'object') {
    return { ok: false, error: 'این فایل، پشتیبان این ماشین‌حساب نیست' };
  }
  const entries = Object.entries(file.data).filter(([k]) => k.startsWith(STORAGE_PREFIX));
  if (entries.length === 0) return { ok: false, error: 'فایل پشتیبان خالی است' };

  const existing: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) existing.push(key);
  }
  for (const key of existing) store.removeItem(key);
  for (const [key, value] of entries) store.setItem(key, JSON.stringify(value));
  return { ok: true, keys: entries.length };
}

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

const PREFIX = 'investment-calc:ui:';

/**
 * useState that is restored from and written to LocalStorage.
 * `parse` validates the stored value; return null to fall back to `initial`.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  parse: (raw: unknown) => T | null,
): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = PREFIX + key;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) return initial;
      return parse(JSON.parse(raw)) ?? initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* storage full or unavailable */
    }
  }, [storageKey, value]);

  return [value, setValue];
}

/** Parser helpers */
export const oneOf =
  <T extends string>(...options: T[]) =>
  (raw: unknown): T | null =>
    typeof raw === 'string' && (options as string[]).includes(raw) ? (raw as T) : null;

export const numberArray =
  (min: number, max: number, maxLength = 50) =>
  (raw: unknown): number[] | null =>
    Array.isArray(raw)
      ? raw.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max).slice(0, maxLength)
      : null;

export const stringArray = (raw: unknown): string[] | null =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, 50) : null;

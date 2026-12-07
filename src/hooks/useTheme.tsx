import { createContext, useContext, useEffect, useState } from 'react';
import { oneOf, usePersistentState } from './usePersistentState';

export type ThemePreference = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'investment-calc:ui:theme';

/** The theme currently in effect (after resolving "system"). */
export const ThemeContext = createContext<Theme>('light');
export const useTheme = () => useContext(ThemeContext);

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

/** Owns the theme preference, follows the OS when set to "system", and applies the .dark class. */
export function useThemeController(): { preference: ThemePreference; setPreference: (p: ThemePreference) => void; theme: Theme } {
  const [preference, setPreference] = usePersistentState<ThemePreference>('theme', 'system', oneOf('system', 'light', 'dark'));
  const [systemDark, setSystemDark] = useState(() => !!darkQuery()?.matches);

  useEffect(() => {
    const q = darkQuery();
    if (!q) return;
    const onChange = () => setSystemDark(q.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  const theme: Theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f5f7fb');
  }, [theme]);

  return { preference, setPreference, theme };
}

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'rti_theme';

/**
 * Reads the persisted UI theme preference or falls back to system preference.
 * Kept inside src/services/api.ts so UI components never access localStorage directly.
 */
export function getThemePreference(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'light';
}

/**
 * Persists the user's theme preference in localStorage['rti_theme'].
 */
export function setThemePreference(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

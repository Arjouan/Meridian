import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, KEY, type Theme } from '@/lib/theme';

const CHANGED = 'meridian-theme-changed';

const read = (): Theme => (document.documentElement.dataset.theme === 'work' ? 'work' : 'chart');

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  dispatchEvent(new Event(CHANGED));
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage is blocked: the look changes, but only until the page is reloaded.
  }
  apply(theme);
}

function subscribe(onChange: () => void) {
  // Chosen in another tab.
  const onStorage = ({ key, newValue }: StorageEvent) => {
    if (key === KEY) apply(newValue === 'work' || newValue === 'chart' ? newValue : DEFAULT_THEME);
  };
  addEventListener(CHANGED, onChange);
  addEventListener('storage', onStorage);
  return () => {
    removeEventListener(CHANGED, onChange);
    removeEventListener('storage', onStorage);
  };
}

/** The look on screen. Pages are built with the default; the browser corrects it straight away. */
export const useTheme = () => useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);

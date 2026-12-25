'use client';

import { setTheme, useTheme } from './useTheme';

/** Changes the look of the app on this device. CSS shows the name of the other look. */
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <button
      type="button"
      className="theme-switch"
      onClick={() => setTheme(theme === 'work' ? 'chart' : 'work')}
    >
      <span className="visually-hidden">Switch to </span>
      <span className="to-work">Work view</span>
      <span className="to-chart">Chart view</span>
    </button>
  );
}

import './globals.css';
import './work.css';
import type { Metadata } from 'next';
import { currentTime, isDemo } from '@/lib/demo';
import { day } from '@/lib/format';
import { DEFAULT_THEME, THEME_SCRIPT } from '@/lib/theme';

export const metadata: Metadata = {
  title: 'Meridian — Vessel Management System',
  description: 'An open-source vessel, container and voyage management system for small and regional shipping carriers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below can change data-theme before React starts.
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {isDemo && (
          <p className="demo-banner">
            Read-only demo with sample data, set on {day(currentTime())}. The real app reads live data from its API.
          </p>
        )}
        {children}
      </body>
    </html>
  );
}

import './globals.css';
import type { Metadata } from 'next';
import { isDemo } from '@/lib/api';

export const metadata: Metadata = {
  title: 'Meridian — Vessel Management System',
  description: 'An open-source vessel, container and voyage management system for small and regional shipping carriers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {isDemo && (
          <p className="bg-navy px-6 py-2 text-center text-sm text-white">
            Read-only demo with sample data. The real app reads from a REST API and a PostgreSQL database.
          </p>
        )}
        {children}
      </body>
    </html>
  );
}

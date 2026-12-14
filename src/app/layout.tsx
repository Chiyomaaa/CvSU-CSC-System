import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { CscProvider } from '@/components/csc-provider';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = {
  title: 'CSC Organization System | Computer Science Clique',
  description:
    'Internal operations engine for execution tracking, governance logbooks, asset custody, and financial auditing.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <CscProvider>
          <Suspense fallback={null}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </CscProvider>
      </body>
    </html>
  );
}

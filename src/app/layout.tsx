import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Doto } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import './globals.css';
import { CscProvider } from '@/components/csc-provider';
import { AppShell } from '@/components/app-shell';
import { TourProvider } from '@/components/tour-provider';
import { ToastProvider } from '@/components/ui/toast';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const doto = Doto({
  variable: '--font-doto',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Clique | Computer Science Clique',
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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${doto.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <CscProvider>
            <ToastProvider>
              <Suspense fallback={null}>
                <TourProvider>
                  <AppShell>{children}</AppShell>
                </TourProvider>
              </Suspense>
            </ToastProvider>
          </CscProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

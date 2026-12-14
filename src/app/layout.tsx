import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { CscProvider } from '@/components/csc-provider';
import { AppShell } from '@/components/app-shell';
import { ToastProvider } from '@/components/ui/toast';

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
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before first paint (UI-3). Storage access can throw, so it is guarded. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('csc-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}",
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <CscProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </ToastProvider>
        </CscProvider>
      </body>
    </html>
  );
}

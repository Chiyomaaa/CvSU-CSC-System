import React, { Suspense } from 'react';
import { Instrument_Serif } from 'next/font/google';
import LoginClient from '@/components/login-client';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: 'italic',
  display: 'swap',
});

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginClient variant="admin" adminScriptFontClassName={instrumentSerif.className} />
    </Suspense>
  );
}

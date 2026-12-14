import React, { Suspense } from 'react';
import LoginClient from './login-client';
import { isDevPasswordLoginEnabled } from '@/lib/dev-auth'; // TEMPORARY DEV LOGIN - REMOVE

export default function LoginPage() {
  const devPasswordEnabled = isDevPasswordLoginEnabled(); // TEMPORARY DEV LOGIN - REMOVE

  return (
    <Suspense fallback={null}>
      <LoginClient devPasswordEnabled={devPasswordEnabled} />
    </Suspense>
  );
}

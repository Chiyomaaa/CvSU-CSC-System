'use client';

import React, { createContext, useCallback, useContext } from 'react';
import { Toaster, toast } from 'sonner';
import { useTheme } from 'next-themes';

type ToastKind = 'success' | 'error' | 'info';

const ToastContext = createContext<((kind: ToastKind, message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();

  const push = useCallback((kind: ToastKind, message: string) => {
    if (kind === 'success') {
      toast.success(message);
    } else if (kind === 'error') {
      toast.error(message);
    } else {
      toast.info(message);
    }
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        richColors
        closeButton
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside ToastProvider');
  return push;
}

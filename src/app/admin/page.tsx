'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AccessRestricted } from '@/components/access-restricted';
import { useCsc } from '@/components/csc-provider';

export default function AdminPage() {
  const { loading, currentProfile } = useCsc();
  const router = useRouter();
  const canAccessAdmin = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';

  useEffect(() => {
    if (!loading && canAccessAdmin) {
      router.replace('/admin/officers');
    }
  }, [canAccessAdmin, loading, router]);

  if (loading || canAccessAdmin) {
    return (
      <main
        role="status"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#080b0f] px-5 text-center font-mono text-xs uppercase tracking-widest text-slate-400"
      >
        Verifying administrator access...
      </main>
    );
  }

  return <AccessRestricted />;
}

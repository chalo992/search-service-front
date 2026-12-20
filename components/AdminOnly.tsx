'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAccount } from '@/contexts/AccountContext';

/**
 * Envuelve las páginas de administración. Es solo para la interfaz: la protección
 * real está en el back (los endpoints /admin/* responden 403 a quien no es admin).
 *
 * Si entra alguien que no es admin (por ejemplo, después de cambiar de cuenta
 * estando en una página de admin), se lo lleva directo a "Mis sitios".
 */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const { status, isAdmin } = useAccount();
  const router = useRouter();
  const redirect = status !== 'loading' && !isAdmin;

  useEffect(() => {
    if (redirect) router.replace('/sites');
  }, [redirect, router]);

  if (status === 'loading' || redirect) return <div className="card">Cargando…</div>;
  return <>{children}</>;
}

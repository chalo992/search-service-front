'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SiteForm } from '@/components/SiteForm';
import { AdminOnly } from '@/components/AdminOnly';

export default function NewSitePage() {
  return (
    <AdminOnly>
      <Suspense fallback={<div className="card">Cargando…</div>}>
        <NewSite />
      </Suspense>
    </AdminOnly>
  );
}

function NewSite() {
  // /sites/new?owner=<id> preselecciona el usuario (botón "Asignar sitio" en Usuarios)
  const owner = useSearchParams().get('owner') || undefined;
  return <SiteForm defaultOwner={owner} />;
}

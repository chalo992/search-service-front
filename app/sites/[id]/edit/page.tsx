'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { getSite } from '@/lib/api';
import { SiteForm } from '@/components/SiteForm';
import { AdminOnly } from '@/components/AdminOnly';
import type { Site } from '@/types/site';

export default function EditSitePage() {
  return (
    <AdminOnly>
      <EditSite />
    </AdminOnly>
  );
}

function EditSite() {
  const params = useParams<{ id: string }>();
  const [site, setSite] = useState<Site | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getSite(params.id)
      .then(setSite)
      .catch((err) => setError(err instanceof Error ? err.message : 'Error inesperado'));
  }, [params.id]);

  if (error) {
    return <div className="card">No se pudo cargar el sitio: {error}</div>;
  }
  if (!site) {
    return <div className="card">Cargando…</div>;
  }

  return <SiteForm site={site} />;
}

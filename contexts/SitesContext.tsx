'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSites } from '@/lib/api';
import type { Site } from '@/types/site';

interface SitesContextValue {
  sites: Site[];
  loading: boolean;
  error: string | null;
  /** silent = no muestra "Cargando…" (para refrescos automáticos) */
  refresh: (opts?: { silent?: boolean }) => Promise<void>;
}

const SitesContext = createContext<SitesContextValue | null>(null);

export function SitesProvider({ children }: { children: React.ReactNode }) {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await getSites();
      setSites(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos conectarnos con el servidor');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <SitesContext.Provider value={{ sites, loading, error, refresh }}>{children}</SitesContext.Provider>
  );
}

export function useSites() {
  const ctx = useContext(SitesContext);
  if (!ctx) throw new Error('useSites debe usarse dentro de <SitesProvider>');
  return ctx;
}

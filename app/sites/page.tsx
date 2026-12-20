'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSites } from '@/contexts/SitesContext';
import { getDocumentsCount } from '@/lib/api';
import { useAccount } from '@/contexts/AccountContext';
import { frequencyLabelFor } from '@/lib/frequency';
import { depthLabel, formatDate, isRunning, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { StatusPill } from '@/components/StatusPill';

const AUTO_REFRESH_MS = 15_000;

export default function SitesPanelPage() {
  const { sites, loading, error, refresh } = useSites();
  const { isAdmin, status } = useAccount();
  const router = useRouter();
  const now = useNow(15_000);
  const [docsCount, setDocsCount] = useState<number | null>(null);
  const [filter, setFilter] = useState('');

  // El estado del crawler cambia solo: refresco silencioso periódico
  useEffect(() => {
    const t = setInterval(() => refresh({ silent: true }), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    getDocumentsCount()
      .then(setDocsCount)
      .catch(() => setDocsCount(null));
  }, [sites]);

  const running = sites.filter((s) => isRunning(s, now)).length;
  const active = sites.filter((s) => s.active).length;
  const failed = sites.filter((s) => s.lastStatus === 'failed').length;

  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? sites.filter((s) => `${s.name} ${s.url}`.toLowerCase().includes(f)) : sites;
  }, [sites, filter]);

  // El admin gestiona todos los sitios desde "Todos los sitios"
  useEffect(() => {
    if (status === 'ready' && isAdmin) router.replace('/admin/sites');
  }, [status, isAdmin, router]);

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Mis sitios</h1>
          <p>Los sitios web que un administrador cargó para vos. El sistema los revisa solo, cada cierto tiempo, y guarda su contenido para que lo puedas buscar.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => refresh()}>
            ↻ Actualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="card alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="stat-cards">
        <div className="stat-card">
          <div className="n">{sites.length}</div>
          <div className="l">Sitios en tu cuenta ({active} activos)</div>
        </div>
        <div className="stat-card">
          <div className="n" style={{ color: '#7ff2df' }}>
            {running}
          </div>
          <div className="l">Revisándose ahora</div>
        </div>
        <div className="stat-card">
          <div className="n">{docsCount ?? '—'}</div>
          <div className="l">Contenidos guardados</div>
        </div>
        <div className="stat-card">
          <div className="n" style={{ color: failed ? 'var(--danger)' : 'var(--text)' }}>
            {failed}
          </div>
          <div className="l">Con problemas en la última revisión</div>
        </div>
      </div>

      {sites.length > 4 && (
        <input
          type="text"
          className="filter-input"
          placeholder="Filtrar por nombre o URL…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Sitio</th>
              <th>Alcance</th>
              <th>Se revisa</th>
              <th>Última revisión</th>
              <th>Próxima revisión</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading && sites.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  Cargando sitios…
                </td>
              </tr>
            )}
            {!loading && sites.length === 0 && !error && (
              <tr>
                <td colSpan={7} className="empty">
                  Todavía no tenés sitios asignados. <Link href="/chat">Escribile a un administrador</Link> para pedir los
                  sitios que querés tener en tu cuenta.
                </td>
              </tr>
            )}
            {visible.map((s) => {
              const runningNow = isRunning(s, now);
              return (
                <tr key={s._id}>
                  <td>
                    <Link href={`/sites/${s._id}`} className="site-name link">
                      {s.name}
                    </Link>
                    <div className="site-url">{s.url}</div>
                  </td>
                  <td className="sub">{depthLabel(s.depth)}</td>
                  <td>{frequencyLabelFor(s.frequency)}</td>
                  <td>
                    {runningNow ? (
                      <StatusPill status="running" />
                    ) : (
                      <>
                        <StatusPill status={s.lastStatus ?? 'never'} />
                        {s.lastRunAt && (
                          <div className="sub" title={formatDate(s.lastRunAt)}>
                            {relativeTime(s.lastRunAt, now)}
                          </div>
                        )}
                      </>
                    )}
                  </td>
                  <td className="sub" title={formatDate(s.nextRunAt)}>
                    {!s.active ? '—' : runningNow ? 'revisando…' : relativeTime(s.nextRunAt, now)}
                  </td>
                  <td>
                    <StatusPill status={s.active ? 'active' : 'paused'} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link href={`/sites/${s._id}`} className="btn btn-sm">
                        Ver detalle
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

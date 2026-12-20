'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { crawlSite, getAdminSites, updateSite } from '@/lib/api';
import { frequencyLabelFor } from '@/lib/frequency';
import { formatDate, isRunning, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useToast } from '@/contexts/ToastContext';
import { AdminOnly } from '@/components/AdminOnly';
import { Pagination } from '@/components/Pagination';
import { StatusPill } from '@/components/StatusPill';
import type { AdminSite, Paginated } from '@/types/site';

const LIMIT = 20;

export default function AdminSitesPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<div className="card">Cargando…</div>}>
        <AdminSites />
      </Suspense>
    </AdminOnly>
  );
}

function AdminSites() {
  const router = useRouter();
  const params = useSearchParams();
  const owner = params.get('owner') || undefined;
  const { showToast } = useToast();
  const now = useNow(15_000);

  const [data, setData] = useState<Paginated<AdminSite> | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getAdminSites({ page, limit: LIMIT, q: query || undefined, owner }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }, [page, query, owner]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  async function act(action: () => Promise<unknown>, ok: string) {
    try {
      await action();
      showToast(ok);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ocurrió un error', 'error');
    }
  }

  const ownerInfo = owner ? data?.items.find((s) => s.owner?._id === owner)?.owner : null;

  return (
    <div className="view active">
      <div className="breadcrumb">
        <Link href="/admin">Administración</Link> / <b>Todos los sitios</b>
      </div>
      <div className="page-head">
        <div>
          <h1>Todos los sitios</h1>
          <p>Todos los sitios cargados. Cada uno pertenece a una persona, que lo ve en su cuenta y puede buscar en su contenido.</p>
        </div>
        <div className="head-actions">
          <Link href={owner ? `/sites/new?owner=${owner}` : '/sites/new'} className="btn btn-primary">
            ＋ Nuevo sitio
          </Link>
        </div>
      </div>

      {owner && (
        <div className="filter-chip">
          Mostrando los sitios de <b>{ownerInfo?.name || ownerInfo?.email || 'un usuario'}</b>
          <button className="btn btn-sm btn-ghost" onClick={() => router.push('/admin/sites')}>
            ✕ Quitar filtro
          </button>
        </div>
      )}

      {error && <div className="card alert" style={{ marginBottom: 16 }}>{error}</div>}

      <input
        type="text"
        className="filter-input"
        placeholder="Buscar por nombre o dirección…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Sitio</th>
              <th>Pertenece a</th>
              <th>Se revisa</th>
              <th>Última revisión</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  Todavía no hay sitios. <Link href="/sites/new">Cargá el primero</Link>.
                </td>
              </tr>
            )}
            {data?.items.map((s) => {
              const running = isRunning(s, now);
              return (
                <tr key={s._id}>
                  <td>
                    <Link href={`/sites/${s._id}`} className="site-name link">
                      {s.name}
                    </Link>
                    <div className="site-url">{s.url}</div>
                  </td>
                  <td>
                    {s.owner ? (
                      <Link href={`/admin/sites?owner=${s.owner._id}`} className="link">
                        <div className="site-name" style={{ fontWeight: 500 }}>
                          {s.owner.name || '(sin nombre)'}
                        </div>
                        <div className="site-url">{s.owner.email || ''}</div>
                      </Link>
                    ) : (
                      <Link href={`/sites/${s._id}/edit`} className="pill failed" title="Asignalo a un usuario">
                        Sin asignar
                      </Link>
                    )}
                  </td>
                  <td>{frequencyLabelFor(s.frequency)}</td>
                  <td>
                    {running ? <StatusPill status="running" /> : <StatusPill status={s.lastStatus ?? 'never'} />}
                    {!running && s.lastRunAt && (
                      <div className="sub" title={formatDate(s.lastRunAt)}>
                        {relativeTime(s.lastRunAt, now)}
                      </div>
                    )}
                  </td>
                  <td>
                    <StatusPill status={s.active ? 'active' : 'paused'} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link href={`/sites/${s._id}`} className="btn btn-sm">
                        Ver
                      </Link>
                      <button
                        className="btn btn-sm"
                        disabled={running || !s.active}
                        onClick={() => act(() => crawlSite(s._id), `"${s.name}" se está revisando ahora`)}
                      >
                        ▶ Revisar ahora
                      </button>
                      <Link href={`/sites/${s._id}/edit`} className="btn btn-sm btn-ghost">
                        Editar
                      </Link>
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() =>
                          act(
                            () => updateSite(s._id, { active: !s.active }),
                            s.active ? `"${s.name}" pausado` : `"${s.name}" reanudado`,
                          )
                        }
                      >
                        {s.active ? 'Pausar' : 'Reanudar'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={page} limit={LIMIT} total={data.total} onChange={setPage} />}
    </div>
  );
}

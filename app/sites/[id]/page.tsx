'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { crawlSite, deleteSite, getSite, getSnapshots, updateSite } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { useSites } from '@/contexts/SitesContext';
import { useAccount } from '@/contexts/AccountContext';
import { frequencyLabelFor } from '@/lib/frequency';
import { depthLabel, duration, formatDate, isRunning, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { StatusPill } from '@/components/StatusPill';
import { Pagination } from '@/components/Pagination';
import type { Paginated, Site, Snapshot } from '@/types/site';

const LIMIT = 10;

export default function SiteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const { refresh: refreshSites } = useSites();
  const { account, isAdmin } = useAccount();
  const now = useNow(10_000);

  const [site, setSite] = useState<Site | null>(null);
  const [snapshots, setSnapshots] = useState<Paginated<Snapshot> | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [showScripts, setShowScripts] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, snaps] = await Promise.all([getSite(id), getSnapshots(id, page, LIMIT)]);
      setSite(s);
      setSnapshots(snaps);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }, [id, page]);

  useEffect(() => {
    load();
  }, [load]);

  const running = !!site && (isRunning(site, now) || snapshots?.items.some((s) => s.status === 'running'));

  // Mientras corre, refresco cada 5 s para ver el progreso; si no, cada 30 s
  useEffect(() => {
    const t = setInterval(load, running ? 5_000 : 30_000);
    return () => clearInterval(t);
  }, [load, running]);

  async function act(action: () => Promise<unknown>, ok: string) {
    try {
      await action();
      await Promise.all([load(), refreshSites({ silent: true })]);
      showToast(ok);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ocurrió un error', 'error');
    }
  }

  async function handleDelete() {
    if (!site) return;
    if (!window.confirm(`¿Eliminar "${site.name}"? También se borra todo el contenido que se guardó de este sitio. No se puede deshacer.`)) return;
    try {
      await deleteSite(site._id);
      await refreshSites({ silent: true });
      showToast(`"${site.name}" eliminado`);
      router.push('/admin/sites');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
    }
  }

  if (error && !site) return <div className="card alert">No se pudo cargar el sitio: {error}</div>;
  if (!site) return <div className="card">Cargando…</div>;

  return (
    <div className="view active">
      <div className="breadcrumb">
        {isAdmin ? <Link href="/admin/sites">Todos los sitios</Link> : <Link href="/sites">Mis sitios</Link>}{' '}
        / <b>{site.name}</b>
      </div>
      {isAdmin && account && site.owner && site.owner !== account.id && (
        <div className="admin-note">◆ Este sitio es de otro usuario. Lo podés ver y modificar porque sos administrador.</div>
      )}
      <div className="page-head">
        <div>
          <h1>{site.name}</h1>
          <p>
            <a href={site.url} target="_blank" rel="noreferrer" className="site-url">
              {site.url} ↗
            </a>
          </p>
        </div>
        {isAdmin && (
        <div className="head-actions">
          <button
            className="btn btn-primary"
            disabled={running || !site.active}
            onClick={() => act(() => crawlSite(site._id), 'Listo: el sitio se está revisando ahora')}
          >
            {running ? 'Revisando…' : '▶ Revisar ahora'}
          </button>
          <Link href={`/sites/${site._id}/edit`} className="btn">
            Editar
          </Link>
          <button
            className="btn"
            onClick={() =>
              act(() => updateSite(site._id, { active: !site.active }), site.active ? 'Sitio pausado: no se va a revisar hasta que lo reanudes' : 'Sitio reanudado')
            }
          >
            {site.active ? 'Pausar' : 'Reanudar'}
          </button>
          <button className="btn btn-danger" onClick={handleDelete}>
            Eliminar
          </button>
        </div>
        )}
      </div>

      <div className="stat-cards">
        <div className="stat-card">
          <div className="n">
            <StatusPill status={site.active ? 'active' : 'paused'} />
          </div>
          <div className="l">
            {depthLabel(site.depth)} · se revisa {frequencyLabelFor(site.frequency).toLowerCase()}
          </div>
        </div>
        <div className="stat-card">
          <div className="n small">{running ? 'Revisando…' : site.lastRunAt ? relativeTime(site.lastRunAt, now) : 'Nunca'}</div>
          <div className="l">Última revisión {site.lastRunAt && `· ${formatDate(site.lastRunAt)}`}</div>
        </div>
        <div className="stat-card">
          <div className="n small">{site.active ? relativeTime(site.nextRunAt, now) : '—'}</div>
          <div className="l">Próxima revisión {site.active && site.nextRunAt && `· ${formatDate(site.nextRunAt)}`}</div>
        </div>
        <div className="stat-card">
          <div className="n">{snapshots?.total ?? '—'}</div>
          <div className="l">Revisiones guardadas</div>
        </div>
      </div>

      <div className="section-title">Historial de revisiones</div>
      <p className="hint" style={{ marginTop: 0, marginBottom: 10 }}>
        Cada vez que el sistema recorre el sitio guarda una copia de lo que encontró. Entrá a una revisión para ver su
        contenido.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Páginas visitadas</th>
              <th>Contenidos</th>
              <th>Páginas con error</th>
              <th>Duración</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {snapshots?.items.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  {site.active
                    ? 'Todavía no se revisó. La primera revisión arranca sola apenas se carga el sitio; en unos minutos aparece acá.'
                    : 'El sitio está pausado, por eso todavía no se revisó.'}
                </td>
              </tr>
            )}
            {snapshots?.items.map((snap) => (
              <tr key={snap._id}>
                <td>
                  <Link href={`/snapshots/${snap._id}`} className="link">
                    {formatDate(snap.startedAt)}
                  </Link>
                  <div className="sub">{relativeTime(snap.startedAt, now)}</div>
                </td>
                <td>
                  <StatusPill status={snap.status} />
                  {snap._id === site.lastSnapshot && <span className="badge" style={{ marginLeft: 6 }}>en uso en la búsqueda</span>}
                </td>
                <td>{snap.pagesVisited}</td>
                <td>{snap.documentsCount}</td>
                <td style={{ color: snap.pagesFailed ? 'var(--danger)' : undefined }}>{snap.pagesFailed}</td>
                <td className="sub">{duration(snap.startedAt, snap.finishedAt)}</td>
                <td>
                  <div className="row-actions">
                    <Link href={`/snapshots/${snap._id}`} className="btn btn-sm">
                      Ver contenido
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {snapshots && <Pagination page={page} limit={LIMIT} total={snapshots.total} onChange={setPage} />}

      {isAdmin && (
      <div className="toggle-row" style={{ marginTop: 22 }} onClick={() => setShowScripts((v) => !v)}>
        <div className="l">
          <b>Configuración técnica</b>
          <p>El código que decide qué información se guarda{site.pageResolverScript ? ' y qué enlaces se siguen' : ''}. Solo lo ven los administradores.</p>
        </div>
        <span className="btn btn-sm btn-ghost">{showScripts ? 'Ocultar' : 'Ver'}</span>
      </div>
      )}
      {isAdmin && showScripts && (
        <div className="grid2">
          <div>
            <div className="code-toolbar">
              <span>Código · qué información guardar</span>
            </div>
            <pre className="code-view">{site.extractorScript}</pre>
          </div>
          <div>
            <div className="code-toolbar">
              <span>Código · qué enlaces seguir</span>
            </div>
            <pre className="code-view">{site.pageResolverScript || '// No configurado: se siguen todos los enlaces de la página'}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

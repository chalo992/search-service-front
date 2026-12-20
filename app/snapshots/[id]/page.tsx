'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getSnapshot, getSnapshotDocuments } from '@/lib/api';
import { duration, formatDate, siteName } from '@/lib/format';
import { StatusPill } from '@/components/StatusPill';
import { Pagination } from '@/components/Pagination';
import { DocumentCard } from '@/components/DocumentCard';
import type { CrawledDocument, Paginated, Snapshot } from '@/types/site';

const LIMIT = 20;

export default function SnapshotPage() {
  const { id } = useParams<{ id: string }>();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [docs, setDocs] = useState<Paginated<CrawledDocument> | null>(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  // El filtro se aplica en el servidor sobre TODA la revisión (no solo la página actual)
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(filter.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [filter]);

  const load = useCallback(async () => {
    try {
      const [snap, d] = await Promise.all([getSnapshot(id), getSnapshotDocuments(id, page, LIMIT, query)]);
      setSnapshot(snap);
      setDocs(d);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }, [id, page, query]);

  useEffect(() => {
    load();
  }, [load]);

  // Si todavía está corriendo, se actualiza solo
  useEffect(() => {
    if (snapshot?.status !== 'running') return;
    const t = setInterval(load, 5_000);
    return () => clearInterval(t);
  }, [snapshot?.status, load]);

  const visibleDocs = docs?.items ?? [];

  if (error && !snapshot) return <div className="card alert">No se pudo cargar esta revisión: {error}</div>;
  if (!snapshot) return <div className="card">Cargando…</div>;

  const site = typeof snapshot.site === 'object' ? snapshot.site : null;

  return (
    <div className="view active">
      <div className="breadcrumb">
        <Link href="/sites">Sitios</Link> /{' '}
        {site ? <Link href={`/sites/${site._id}`}>{siteName(site)}</Link> : 'Sitio'} /{' '}
        <b>Revisión del {formatDate(snapshot.startedAt)}</b>
      </div>
      <div className="page-head">
        <div>
          <h1>
            Revisión del {formatDate(snapshot.startedAt)} <StatusPill status={snapshot.status} />
          </h1>
          <p>Esto es lo que el sistema encontró y guardó del sitio en esta revisión.</p>
        </div>
      </div>

      <div className="stat-cards">
        <div className="stat-card">
          <div className="n">{snapshot.pagesVisited}</div>
          <div className="l">Páginas visitadas</div>
        </div>
        <div className="stat-card">
          <div className="n">{snapshot.documentsCount}</div>
          <div className="l">Contenidos guardados</div>
        </div>
        <div className="stat-card">
          <div className="n" style={{ color: snapshot.pagesFailed ? 'var(--danger)' : undefined }}>
            {snapshot.pagesFailed}
          </div>
          <div className="l">Páginas con error</div>
        </div>
        <div className="stat-card">
          <div className="n small">{duration(snapshot.startedAt, snapshot.finishedAt)}</div>
          <div className="l">Tiempo que tardó</div>
        </div>
      </div>

      {!!snapshot.crawlErrors?.length && (
        <details className="card errors-card">
          <summary>
            {snapshot.crawlErrors.length === 1 ? 'Hubo 1 página que no se pudo leer' : `Hubo ${snapshot.crawlErrors.length} páginas que no se pudieron leer`} (ver detalle)
          </summary>
          <ul>
            {snapshot.crawlErrors.map((e, i) => (
              <li key={i}>
                <span className="site-url">{e.url}</span> — {e.message}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="section-title">Contenido encontrado</div>
      {((docs?.total ?? 0) > 3 || query) && (
        <input
          type="text"
          className="filter-input"
          placeholder="Buscar dentro de esta lista…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      )}
      {docs?.items.length === 0 && query && (
        <div className="card empty">No hay contenidos de esta revisión que contengan “{query}”.</div>
      )}
      {docs?.items.length === 0 && !query && (
        <div className="card empty">
          {snapshot.status === 'running' ? 'El sistema todavía está revisando el sitio. Volvé en unos minutos…' : 'En esta revisión no se encontró contenido para guardar.'}
        </div>
      )}
      <div className="doc-list">
        {visibleDocs.map((d) => (
          <DocumentCard key={d._id} doc={d} highlight={filter} />
        ))}
      </div>
      {docs && <Pagination page={page} limit={LIMIT} total={docs.total} onChange={setPage} />}
    </div>
  );
}

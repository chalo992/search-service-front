'use client';

import { useState } from 'react';
import type { CrawledDocument } from '@/types/site';
import { siteName } from '@/lib/format';
import { useAccount } from '@/contexts/AccountContext';

/** Nombres en español para los datos más comunes que devuelven los extractores. */
const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  title: 'Título',
  url: 'Enlace',
  description: 'Descripción',
  summary: 'Resumen',
  content: 'Contenido',
  text: 'Texto',
  price: 'Precio',
  availability: 'Disponibilidad',
  stock: 'Stock',
  rating: 'Puntuación',
  category: 'Categoría',
  categories: 'Categorías',
  tags: 'Etiquetas',
  author: 'Autor',
  date: 'Fecha',
  image: 'Imagen',
  brand: 'Marca',
  location: 'Ubicación',
};

function fieldLabel(key: string) {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function fieldValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(fieldValue).filter(Boolean).join(', ');
  if (typeof value === 'object')
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${fieldLabel(k)}: ${fieldValue(v)}`)
      .join(' · ');
  return String(value);
}

interface DocumentCardProps {
  doc: Pick<CrawledDocument, 'url' | 'name' | 'title' | 'description' | 'data'> & Partial<CrawledDocument>;
  highlight?: string;
  showSite?: boolean;
}

/** Un documento extraído (= datos de una página visitada). */
export function DocumentCard({ doc, highlight, showSite }: DocumentCardProps) {
  const [open, setOpen] = useState(false);
  const { isAdmin } = useAccount();
  const title = doc.name || doc.title || doc.url;
  const description = doc.description ? doc.description.slice(0, 320) : '';

  return (
    <div className="doc-card">
      <div className="doc-head">
        <div style={{ minWidth: 0 }}>
          <div className="doc-title">
            <Highlight text={title} terms={highlight} />
          </div>
          <a className="doc-url" href={doc.url} target="_blank" rel="noreferrer">
            {doc.url}
          </a>
        </div>
        <div className="doc-meta">
          {showSite && siteName(doc.site) && <span className="badge">{siteName(doc.site)}</span>}
          {isAdmin && typeof doc.score === 'number' && <span className="badge">score {doc.score.toFixed(2)}</span>}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen((v) => !v)}>
            {open ? 'Ocultar detalles' : 'Ver todos los detalles'}
          </button>
        </div>
      </div>
      {description && (
        <p className="doc-desc">
          <Highlight text={description + (doc.description!.length > 320 ? '…' : '')} terms={highlight} />
        </p>
      )}
      {open &&
        (isAdmin ? (
          <pre className="json-box">{JSON.stringify(doc.data ?? doc, null, 2)}</pre>
        ) : (
          <DataList data={(doc.data as Record<string, unknown>) ?? { name: doc.name, url: doc.url, description: doc.description }} />
        ))}
    </div>
  );
}

/** Los datos del contenido como lista "Nombre: valor" (para usuarios, sin JSON). */
function DataList({ data }: { data: Record<string, unknown> }) {
  const rows = Object.entries(data)
    .map(([key, value]) => ({ key, label: fieldLabel(key), value: fieldValue(value) }))
    .filter((r) => r.value);
  if (!rows.length) return <p className="hint">Este contenido no tiene más datos.</p>;
  return (
    <dl className="doc-fields">
      {rows.map((r) => (
        <div key={r.key} className="doc-field">
          <dt>{r.label}</dt>
          <dd>
            {/^https?:\/\//.test(r.value) ? (
              <a href={r.value} target="_blank" rel="noreferrer" className="doc-url">
                {r.value}
              </a>
            ) : (
              r.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Highlight({ text, terms }: { text: string; terms?: string }) {
  const words = (terms || '')
    .replace(/["+]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}
    </>
  );
}

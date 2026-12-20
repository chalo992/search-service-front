'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { API_URL, getAccount, search } from '@/lib/api';
import { isOwnApiKey, loadStoredApiKey, storeApiKey } from '@/lib/auth';
import { DocumentCard } from '@/components/DocumentCard';
import { Pagination } from '@/components/Pagination';
import { CopyButton } from '@/components/CopyButton';
import { useAccount } from '@/contexts/AccountContext';
import type { Account, SearchResult } from '@/types/site';

const LIMIT = 10;

export default function SearchPage() {
  const { isAdmin } = useAccount();
  const [apiKey, setApiKey] = useState('');
  const [q, setQ] = useState('');
  const [allSnapshots, setAllSnapshots] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showIntegration, setShowIntegration] = useState(false);
  // Datos frescos de la cuenta (si tiene clave y su prefijo), para no usar claves de otra persona
  const [me, setMe] = useState<Account | null>(null);

  useEffect(() => {
    getAccount()
      .then((account) => {
        setMe(account);
        const stored = loadStoredApiKey(account.id);
        // Solo se precarga si es la clave vigente de ESTA cuenta
        if (stored && isOwnApiKey(stored, account)) setApiKey(stored);
        else if (stored) storeApiKey(account.id, '');
      })
      .catch(() => setMe(null));
  }, []);

  async function runSearch(targetPage = 1) {
    if (!q.trim()) return;
    if (!apiKey.trim()) {
      setError(
        me && !me.hasApiKey
          ? 'Todavía no tenés una clave de acceso. Creala en "Mi cuenta" y pegala acá.'
          : 'Falta tu clave de acceso. Pegala acá o creá una nueva en "Mi cuenta".',
      );
      return;
    }
    // Esta pantalla busca en TUS sitios: no se acepta la clave de otra cuenta
    if (me && !isOwnApiKey(apiKey, me)) {
      setResult(null);
      setError(
        me.hasApiKey
          ? 'Esa clave no es la de tu cuenta (o ya no está vigente). Usá la tuya o creá una nueva en "Mi cuenta".'
          : 'Esa clave no es de tu cuenta. Todavía no tenés una: creala en "Mi cuenta".',
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await search(q.trim(), apiKey.trim(), { page: targetPage, limit: LIMIT, allSnapshots });
      setResult(res);
      setPage(targetPage);
      if (me) storeApiKey(me.id, apiKey.trim());
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'No se pudo hacer la búsqueda. Probá de nuevo en un momento.');
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(1);
  }

  const query = encodeURIComponent(q.trim() || 'palabra1 palabra2').replace(/%20/g, '+');
  const keyText = apiKey.trim() || '<TU-CLAVE>';
  const curl = `curl "${API_URL}/search?q=${query}" \\\n  -H "Authorization: ${keyText}"`;
  const js = `const res = await fetch('${API_URL}/search?q=${query}', {
  headers: { Authorization: '${keyText}' },
});
const { total, results } = await res.json();`;

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Buscar</h1>
          {isAdmin ? (
            <p>
              Escribí una o varias palabras y buscamos en el contenido de los sitios asignados a tu cuenta. Para ver los
              sitios de todos los usuarios, entrá a <Link href="/admin/sites">Todos los sitios</Link>.
            </p>
          ) : (
            <p>
              Escribí una o varias palabras y te mostramos el contenido de tus sitios que coincide. Si querés, también
              podés agregar este buscador a tu propia página web.
            </p>
          )}
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setShowIntegration((v) => !v)}>
            {'</>'} Agregar a mi página web
          </button>
        </div>
      </div>

      {showIntegration && (
        <div className="card" style={{ marginBottom: 16 }}>
          <p className="hint" style={{ marginTop: 0, marginBottom: 12 }}>
            Esta parte es para la persona que programa tu página web: con estos ejemplos puede mostrar los resultados de
            búsqueda en tu sitio. Pasale también tu clave de acceso.
          </p>
          <div className="section-title">Ejemplo desde la terminal (curl)</div>
          <pre className="code-view">{curl}</pre>
          <div style={{ marginTop: 8 }}>
            <CopyButton value={curl} />
          </div>
          <div className="section-title">Ejemplo en JavaScript</div>
          <pre className="code-view">{js}</pre>
          <div style={{ marginTop: 8 }}>
            <CopyButton value={js} />
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            Detalle técnico: <code>q</code> son las palabras a buscar (obligatorio; entre comillas busca la frase
            exacta), <code>page</code> y <code>limit</code> sirven para paginar (máx. 100 por página) y{' '}
            <code>allSnapshots=true</code> incluye también las revisiones anteriores.
          </p>
        </div>
      )}

      <form className="card search-card" onSubmit={onSubmit}>
        <div className="search-row">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='¿Qué estás buscando? Ej: ofertas notebook'
            autoFocus
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !q.trim()}>
            {loading ? 'Buscando…' : '⌕ Buscar'}
          </button>
        </div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Tu clave de acceso</label>
            <input
              type="password"
              className="mono"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Pegá acá tu clave"
              autoComplete="off"
            />
            <div className="hint">
              Es como una contraseña que te identifica. Queda guardada en este navegador para la próxima vez. ¿No tenés
              una? <Link href="/account">Creala acá</Link>.
            </div>
          </div>
          <div className="toggle-row" style={{ alignSelf: 'end', marginBottom: 0 }} onClick={() => setAllSnapshots((v) => !v)}>
            <div className="l">
              <b>Incluir información anterior</b>
              <p>Normalmente buscamos solo en lo más reciente de cada sitio. Activalo para buscar también en revisiones viejas.</p>
            </div>
            <div className={`switch${allSnapshots ? ' on' : ''}`}></div>
          </div>
        </div>
      </form>

      {error && <div className="card alert" style={{ marginTop: 16 }}>{error}</div>}

      {result && (
        <>
          <div className="results-head">
            {result.total === 0 ? (
              <>No encontramos nada para “{result.query}”. Probá con otras palabras.</>
            ) : (
              <>
                <b>{result.total}</b> {result.total === 1 ? 'resultado' : 'resultados'} para “{result.query}”
              </>
            )}
          </div>
          <div className="doc-list">
            {result.results.map((d) => (
              <DocumentCard key={d._id} doc={d} highlight={result.query} showSite />
            ))}
          </div>
          <Pagination page={page} limit={LIMIT} total={result.total} onChange={(p) => runSearch(p)} />
        </>
      )}
    </div>
  );
}

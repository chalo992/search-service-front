'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { generateApiKey, getAccount, revokeApiKey } from '@/lib/api';
import { storeApiKey } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { CopyButton } from '@/components/CopyButton';
import type { Account } from '@/types/site';

export default function AccountPage() {
  const { user, devMode } = useAuth();
  const { showToast } = useToast();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getAccount()
      .then(setAccount)
      .catch((err) => setError(err instanceof Error ? err.message : 'Error inesperado'));
  }, []);

  async function handleGenerate() {
    if (account?.hasApiKey && !window.confirm('Vas a crear una clave nueva y la anterior va a dejar de funcionar (también en tu página web, si la usabas ahí). ¿Seguimos?'))
      return;
    setBusy(true);
    try {
      const res = await generateApiKey();
      setNewKey(res.apiKey);
      if (account) storeApiKey(account.id, res.apiKey);
      setAccount((a) =>
        a ? { ...a, hasApiKey: true, apiKeyPrefix: res.apiKeyPrefix, apiKeyCreatedAt: res.apiKeyCreatedAt } : a,
      );
      showToast('Clave de acceso creada');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear la clave', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    if (!window.confirm('¿Desactivar tu clave de acceso? Si la usás en tu página web, el buscador de esa página va a dejar de funcionar.')) return;
    setBusy(true);
    try {
      await revokeApiKey();
      if (account) storeApiKey(account.id, '');
      setNewKey(null);
      setAccount((a) => (a ? { ...a, hasApiKey: false, apiKeyPrefix: undefined, apiKeyCreatedAt: undefined } : a));
      showToast('Clave de acceso desactivada');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo desactivar la clave', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Mi cuenta</h1>
          <p>Tus datos y tu clave de acceso. La cuenta se creó sola la primera vez que entraste con Google.</p>
        </div>
      </div>

      {error && <div className="card alert" style={{ marginBottom: 16 }}>No se pudo cargar la cuenta: {error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title">Perfil</div>
        <div className="profile">
          {user?.picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.picture} alt="" className="avatar lg" referrerPolicy="no-referrer" />
          ) : (
            <div className="avatar lg avatar-fallback">{(user?.name || '?').charAt(0).toUpperCase()}</div>
          )}
          <div>
            <div className="site-name">{account?.name || user?.name || '—'}</div>
            <div className="site-url">{account?.email || user?.email || '—'}</div>
            <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>
              <span className={`pill ${account?.role === 'admin' ? 'admin' : 'paused'}`}>
                {account?.role === 'admin' ? 'Administrador' : 'Usuario'}
              </span>
              {devMode && <span className="badge optional">modo desarrollo</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-title">Clave de acceso</div>
        <p className="hint" style={{ marginTop: 0, marginBottom: 12 }}>
          Funciona como una contraseña para usar el buscador desde la pantalla <Link href="/search">Buscar</Link> o
          desde tu propia página web. No la compartas con nadie que no deba usarla.
        </p>

        {newKey && (
          <div className="key-reveal">
            <b>Copiá tu clave ahora y guardala en un lugar seguro: por seguridad no la vamos a volver a mostrar.</b>
            <div className="apikey-row" style={{ marginTop: 10 }}>
              <input type="text" readOnly value={newKey} className="mono" onFocus={(e) => e.target.select()} />
              <CopyButton value={newKey} />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              Ya quedó guardada en este navegador, así que en <Link href="/search">Buscar</Link> no hace falta pegarla.
            </p>
          </div>
        )}

        {account && !account.hasApiKey && !newKey && (
          <p className="muted">Todavía no tenés una clave. Creala con el botón de abajo.</p>
        )}
        {account?.hasApiKey && (
          <div className="kv">
            <span>Tu clave</span>
            <code>{account.apiKeyPrefix}-••••-••••-••••-••••••••••••</code>
            <span>Creada el</span>
            <span>{formatDate(account.apiKeyCreatedAt)}</span>
          </div>
        )}

        <div className="form-actions">
          {account?.hasApiKey && (
            <button className="btn btn-danger" onClick={handleRevoke} disabled={busy}>
              Desactivar clave
            </button>
          )}
          <button className="btn btn-primary" onClick={handleGenerate} disabled={busy || !account}>
            {account?.hasApiKey ? '↻ Crear una clave nueva' : '＋ Crear mi clave'}
          </button>
        </div>
      </div>
    </div>
  );
}

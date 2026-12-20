'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAdminAccounts, getAdminStats, setAccountDisabled } from '@/lib/api';
import { formatDate, relativeTime } from '@/lib/format';
import { useAccount } from '@/contexts/AccountContext';
import { useToast } from '@/contexts/ToastContext';
import { AdminOnly } from '@/components/AdminOnly';
import { Pagination } from '@/components/Pagination';
import type { AdminAccount, AdminStats, Paginated, Role } from '@/types/site';

const LIMIT = 15;

export default function AdminPage() {
  return (
    <AdminOnly>
      <AdminDashboard />
    </AdminOnly>
  );
}

function AdminDashboard() {
  const { account: me } = useAccount();
  const { showToast } = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [accounts, setAccounts] = useState<Paginated<AdminAccount> | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([
        getAdminStats(),
        getAdminAccounts({ page, limit: LIMIT, q: query || undefined, role: role || undefined }),
      ]);
      setStats(s);
      setAccounts(a);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }, [page, query, role]);

  useEffect(() => {
    load();
  }, [load]);

  // Búsqueda con una pequeña demora mientras se escribe
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  async function toggleDisabled(a: AdminAccount) {
    const action = a.disabled ? 'desbloquear' : 'bloquear';
    if (!a.disabled && !window.confirm(`¿Bloquear a ${a.name || a.email}? No va a poder entrar ni usar el buscador hasta que lo desbloquees.`))
      return;
    try {
      await setAccountDisabled(a._id, !a.disabled);
      showToast(`Cuenta ${a.disabled ? 'desbloqueada' : 'bloqueada'}`);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : `No se pudo ${action} la cuenta`, 'error');
    }
  }

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Administración</h1>
          <p>Un resumen de cómo está todo y la lista de personas que usan el sistema.</p>
        </div>
        <div className="head-actions">
          <Link href="/admin/sites" className="btn">
            ▦ Todos los sitios
          </Link>
        </div>
      </div>

      {error && <div className="card alert" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="stat-cards">
        <div className="stat-card">
          <div className="n">{stats?.accounts.total ?? '—'}</div>
          <div className="l">
            Personas registradas · {stats?.accounts.admins ?? 0} administradores · {stats?.accounts.disabled ?? 0} bloqueadas
          </div>
        </div>
        <div className="stat-card">
          <div className="n">{stats?.sites.total ?? '—'}</div>
          <div className="l">
            Sitios · {stats?.sites.active ?? 0} activos · {stats?.sites.running ?? 0} revisándose ahora
          </div>
        </div>
        <div className="stat-card">
          <div className="n">{stats?.documents ?? '—'}</div>
          <div className="l">Contenidos guardados · en {stats?.snapshots ?? 0} revisiones</div>
        </div>
        <div className="stat-card">
          <div className="n" style={{ color: stats?.sites.failed ? 'var(--danger)' : undefined }}>
            {stats?.sites.failed ?? '—'}
          </div>
          <div className="l">Sitios con problemas en la última revisión</div>
        </div>
      </div>

      <div className="section-title">Usuarios</div>
      <div className="toolbar">
        <input
          type="text"
          className="filter-input"
          placeholder="Buscar por nombre o email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          value={role}
          onChange={(e) => {
            setPage(1);
            setRole(e.target.value as Role | '');
          }}
        >
          <option value="">Todas las personas</option>
          <option value="user">Solo usuarios</option>
          <option value="admin">Solo administradores</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Persona</th>
              <th>Tipo</th>
              <th>Sitios</th>
              <th>Tiene clave</th>
              <th>Se registró</th>
              <th>Última actividad</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {accounts?.items.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  No hay cuentas que coincidan.
                </td>
              </tr>
            )}
            {accounts?.items.map((a) => {
              const isMe = a._id === me?.id;
              return (
                <tr key={a._id}>
                  <td>
                    <div className="user-cell">
                      {a.picture ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.picture} alt="" className="avatar" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="avatar avatar-fallback">{(a.name || a.email || '?').charAt(0).toUpperCase()}</div>
                      )}
                      <div>
                        <div className="site-name">
                          {a.name || '(sin nombre)'} {isMe && <span className="badge">vos</span>}
                        </div>
                        <div className="site-url">{a.email || 'sin email'}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`pill ${a.role === 'admin' ? 'admin' : 'paused'}`}>
                      {a.role === 'admin' ? 'Administrador' : 'Usuario'}
                    </span>
                  </td>
                  <td>{a.sitesCount}</td>
                  <td className="sub">{a.hasApiKey ? 'Sí' : '—'}</td>
                  <td className="sub">{formatDate(a.createdAt)}</td>
                  <td className="sub">{a.lastSeenAt ? relativeTime(a.lastSeenAt) : '—'}</td>
                  <td>
                    <span className={`pill ${a.disabled ? 'failed' : 'active'}`}>
                      {a.disabled ? 'Bloqueada' : 'Activa'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      {!a.disabled && (
                        <Link href={`/sites/new?owner=${a._id}`} className="btn btn-sm">
                          ＋ Sitio
                        </Link>
                      )}
                      {a.role !== 'admin' && (
                        <Link href={`/admin/chat?user=${a._id}`} className="btn btn-sm btn-ghost">
                          ✉ Mensaje
                        </Link>
                      )}
                      {a.sitesCount > 0 && (
                        <Link href={`/admin/sites?owner=${a._id}`} className="btn btn-sm">
                          Ver sitios
                        </Link>
                      )}
                      {a.role !== 'admin' && !isMe && (
                        <button
                          className={`btn btn-sm btn-ghost${a.disabled ? '' : ' btn-danger'}`}
                          onClick={() => toggleDisabled(a)}
                        >
                          {a.disabled ? 'Desbloquear' : 'Bloquear'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {accounts && <Pagination page={page} limit={LIMIT} total={accounts.total} onChange={setPage} />}

      <p className="hint" style={{ marginTop: 16 }}>
        Por seguridad, nadie puede hacerse administrador desde esta pantalla. Quien mantiene el sistema lo hace desde el
        servidor con <code>npm run set-role -- email@ejemplo.com admin</code> (la persona tiene que haber entrado al menos
        una vez).
      </p>
    </div>
  );
}

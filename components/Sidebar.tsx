'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSites } from '@/contexts/SitesContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAccount } from '@/contexts/AccountContext';
import { useChat } from '@/contexts/ChatContext';

export function Sidebar() {
  const pathname = usePathname();
  const { sites } = useSites();
  const { user, logout, devMode } = useAuth();
  const { isAdmin } = useAccount();
  const { unread } = useChat();

  const isActive = (href: string, exact = true) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const item = (
    href: string,
    icon: string,
    label: string,
    opts: { exact?: boolean; badge?: number; alert?: boolean } = {},
  ) => (
    <Link href={href} className={`nav-item${isActive(href, opts.exact ?? true) ? ' active' : ''}`}>
      <span className="ic">{icon}</span>
      <span className="label">{label}</span>
      {opts.badge !== undefined && (!opts.alert || opts.badge > 0) && (
        <span className={`nav-badge${opts.alert ? ' alert' : ''}`}>{opts.badge}</span>
      )}
    </Link>
  );

  const sitesActive =
    pathname === '/sites' ||
    pathname === '/admin/sites' ||
    (pathname.startsWith('/sites/') && pathname !== '/sites/new') ||
    pathname.startsWith('/snapshots/');

  return (
    <div className="sidebar">
      <div className="brand">
        <div className="brand-mark">&lt;/&gt;</div>
        <div className="brand-text">
          <b>Search Service</b>
          <span>tus sitios, en un buscador</span>
        </div>
      </div>
      <div className="nav">
        {isAdmin ? (
          <>
            <div className="nav-label">Sitios</div>
            <Link href="/admin/sites" className={`nav-item${sitesActive ? ' active' : ''}`}>
              <span className="ic">▦</span>
              <span className="label">Todos los sitios</span>
            </Link>
            {item('/sites/new', '＋', 'Nuevo sitio')}
          </>
        ) : (
          <>
            <div className="nav-label">Sitios</div>
            <Link href="/sites" className={`nav-item${sitesActive ? ' active' : ''}`}>
              <span className="ic">▤</span>
              <span className="label">Mis sitios</span>
              <span className="nav-badge">{sites.length}</span>
            </Link>
          </>
        )}

        <div className="nav-label">Herramientas</div>
        {item('/search', '⌕', 'Buscar')}
        {!isAdmin && item('/chat', '✉', 'Mensajes', { badge: unread, alert: true })}

        <div className="nav-label">Cuenta</div>
        {item('/account', '⚿', 'Mi cuenta y clave')}

        {isAdmin && (
          <>
            <div className="nav-label">Administración</div>
            {item('/admin', '◆', 'Usuarios y resumen')}
            {item('/admin/chat', '✉', 'Mensajes', { badge: unread, alert: true })}
          </>
        )}
      </div>

      <div className="sidebar-foot user-box">
        {user?.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.picture} alt="" className="avatar" referrerPolicy="no-referrer" />
        ) : (
          <div className="avatar avatar-fallback">{(user?.name || user?.email || '?').charAt(0).toUpperCase()}</div>
        )}
        <div className="user-text">
          <b>{user?.name || user?.email || 'Usuario'}</b>
          <div className="user-sub">
            {isAdmin && <span className="role-badge">administrador</span>}
            {devMode ? (
              <span>modo desarrollo</span>
            ) : (
              <button className="link-btn" onClick={logout}>
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

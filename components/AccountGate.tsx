'use client';

import { useAccount } from '@/contexts/AccountContext';
import { useAuth } from '@/contexts/AuthContext';

/** Si un administrador deshabilitó la cuenta, no se muestra la app. */
export function AccountGate({ children }: { children: React.ReactNode }) {
  const { status, error } = useAccount();
  const { logout } = useAuth();

  if (status !== 'disabled') return <>{children}</>;

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand" style={{ justifyContent: 'center', marginBottom: 18 }}>
          <div className="brand-mark">&lt;/&gt;</div>
          <div className="brand-text">
            <b>Search Service</b>
            <span>tus sitios, en un buscador</span>
          </div>
        </div>
        <h1>Tu cuenta está bloqueada</h1>
        <p className="muted">{error || 'Un administrador bloqueó tu cuenta. Si creés que es un error, contactate con él.'}</p>
        <button className="btn btn-block" onClick={logout}>
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

'use client';

import { useAuth } from '@/contexts/AuthContext';
import { Landing } from '@/components/Landing';

/** Muestra la app solo con sesión iniciada; si no, la pantalla de login. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, error, login } = useAuth();

  if (status === 'authenticated') return <>{children}</>;

  // Sin sesión: vista inicial pública con iniciar sesión / crear cuenta
  if (status === 'unauthenticated')
    return <Landing onLogin={() => login()} onSignup={() => login({ signup: true })} />;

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

        {status === 'loading' && <p className="muted">Verificando sesión…</p>}

        {status === 'misconfigured' && (
          <>
            <h1>Falta configurar Auth0</h1>
            <p className="muted">
              Completá en <code>.env.local</code> las variables <code>NEXT_PUBLIC_AUTH0_DOMAIN</code>,{' '}
              <code>NEXT_PUBLIC_AUTH0_CLIENT_ID</code> y <code>NEXT_PUBLIC_AUTH0_AUDIENCE</code> y reiniciá{' '}
              <code>npm run dev</code>.
            </p>
            <p className="tiny">
              Para probar sin login: <code>NEXT_PUBLIC_AUTH_DISABLED=true</code> en el front y{' '}
              <code>AUTH_DISABLED=true</code> en el back.
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <h1>No se pudo iniciar sesión</h1>
            <p className="muted">{error}</p>
            <button className="btn btn-primary btn-block" onClick={() => login()}>
              Reintentar
            </button>
          </>
        )}
      </div>
    </div>
  );
}

'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Auth0Client, User } from '@auth0/auth0-spa-js';
import { AUTH_CONFIG, isAuthConfigured } from '@/lib/auth';
import { configureAuth } from '@/lib/api';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'misconfigured' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  error: string | null;
  devMode: boolean;
  /** signup = abre directamente la pantalla de registro de Auth0 */
  login: (options?: { signup?: boolean }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface InitResult {
  client: Auth0Client | null;
  authenticated: boolean;
  user: User | null;
  error?: string;
}

// La inicialización se hace UNA sola vez por carga de página. En desarrollo React
// (StrictMode) ejecuta los efectos dos veces: si cada ejecución procesara la vuelta
// de Auth0 (?code=&state=), la segunda fallaría con "Invalid state".
let initPromise: Promise<InitResult> | null = null;

function initAuth(): Promise<InitResult> {
  if (initPromise) return initPromise;
  initPromise = (async (): Promise<InitResult> => {
    const { createAuth0Client } = await import('@auth0/auth0-spa-js');
    const client = await createAuth0Client({
      domain: AUTH_CONFIG.domain,
      clientId: AUTH_CONFIG.clientId,
      authorizationParams: { redirect_uri: window.location.origin, audience: AUTH_CONFIG.audience },
      cacheLocation: 'localstorage',
      useRefreshTokens: true,
    });

    const params = new URLSearchParams(window.location.search);

    // Auth0 devolvió un error (?error=...&error_description=...)
    if (params.has('error')) {
      const description = params.get('error_description') || params.get('error') || 'No se pudo iniciar sesión con Google';
      window.history.replaceState({}, document.title, window.location.pathname);
      return { client, authenticated: false, user: null, error: `Auth0 rechazó el login: ${description}` };
    }

    // Vuelta del login de Auth0 (?code=...&state=...)
    if (params.has('code') && params.has('state')) {
      try {
        const { appState } = await client.handleRedirectCallback<{ returnTo?: string }>();
        window.history.replaceState({}, document.title, appState?.returnTo || '/sites');
      } catch (err) {
        window.history.replaceState({}, document.title, window.location.pathname);
        if (!(await client.isAuthenticated())) {
          return {
            client,
            authenticated: false,
            user: null,
            error: err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión',
          };
        }
      }
    }

    const authenticated = await client.isAuthenticated();
    return { client, authenticated, user: authenticated ? ((await client.getUser()) ?? null) : null };
  })();
  initPromise.catch(() => {
    initPromise = null; // permitir reintentar si falló la inicialización
  });
  return initPromise;
}

/**
 * Single Sign On con Auth0 (login con Google).
 * Usa el SDK SPA: obtiene un access token para la API (audience) y lo manda al
 * backend como "Authorization: Bearer <token>".
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<Auth0Client | null>(null);

  useEffect(() => {
    if (AUTH_CONFIG.disabled) {
      configureAuth(async () => undefined, () => undefined);
      setUser({ name: 'Usuario de desarrollo', email: 'dev@localhost' });
      setStatus('authenticated');
      return;
    }
    if (!isAuthConfigured()) {
      setStatus('misconfigured');
      return;
    }

    let cancelled = false;
    initAuth()
      .then((result) => {
        if (cancelled) return;
        setClient(result.client);
        if (result.client) {
          const auth0 = result.client;
          configureAuth(
            async () => {
              try {
                return await auth0.getTokenSilently();
              } catch {
                setStatus('unauthenticated');
                return undefined;
              }
            },
            () => setStatus('unauthenticated'),
          );
        }
        if (result.error) {
          setError(result.error);
          setStatus('error');
          return;
        }
        setUser(result.user);
        setStatus(result.authenticated ? 'authenticated' : 'unauthenticated');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (options?: { signup?: boolean }) => {
    const auth0 = client ?? (await initAuth().catch(() => null))?.client;
    // select_account: Google siempre pregunta con qué cuenta entrar (aunque ya haya
    // una sesión de Google abierta en el navegador). Solo en el login explícito:
    // la renovación silenciosa de la sesión no muestra nada.
    const authorizationParams: Record<string, string> = { prompt: 'select_account' };
    if (AUTH_CONFIG.connection) authorizationParams.connection = AUTH_CONFIG.connection;
    if (options?.signup) authorizationParams.screen_hint = 'signup';
    await auth0?.loginWithRedirect({
      authorizationParams,
      // Al volver del login se regresa a la página donde estaba, salvo las de admin:
      // como se puede entrar con otra cuenta, la nueva puede no ser administradora.
      appState: {
        returnTo:
          window.location.pathname === '/' || window.location.pathname.startsWith('/admin')
            ? '/sites'
            : window.location.pathname,
      },
    });
  }, [client]);

  const logout = useCallback(async () => {
    if (AUTH_CONFIG.disabled) return;
    await client?.logout({ logoutParams: { returnTo: window.location.origin } });
  }, [client]);

  return (
    <AuthContext.Provider value={{ status, user, error, devMode: AUTH_CONFIG.disabled, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}

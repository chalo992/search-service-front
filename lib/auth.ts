export const AUTH_CONFIG = {
  domain: (process.env.NEXT_PUBLIC_AUTH0_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/+$/, ''),
  clientId: process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID || '',
  audience: process.env.NEXT_PUBLIC_AUTH0_AUDIENCE || '',
  // Opcional: "google-oauth2" para ir directo al login de Google
  connection: process.env.NEXT_PUBLIC_AUTH0_CONNECTION || '',
  // Solo desarrollo: debe coincidir con AUTH_DISABLED=true en el backend
  disabled: process.env.NEXT_PUBLIC_AUTH_DISABLED === 'true',
};

export const isAuthConfigured = () => !!(AUTH_CONFIG.domain && AUTH_CONFIG.clientId && AUTH_CONFIG.audience);

const API_KEY_STORAGE = 'search-service:api-key';

/**
 * La API Key se muestra una sola vez; se guarda en este navegador para la página
 * de búsqueda. Se guarda POR CUENTA: si en la misma compu entran dos personas,
 * ninguna ve (ni usa) la clave de la otra.
 */
const storageKey = (accountId: string) => `${API_KEY_STORAGE}:${accountId}`;

export function loadStoredApiKey(accountId: string): string {
  try {
    localStorage.removeItem(API_KEY_STORAGE); // formato viejo (una sola clave por navegador)
    return localStorage.getItem(storageKey(accountId)) || '';
  } catch {
    return '';
  }
}

export function storeApiKey(accountId: string, value: string) {
  try {
    if (value) localStorage.setItem(storageKey(accountId), value);
    else localStorage.removeItem(storageKey(accountId));
  } catch {
    /* almacenamiento no disponible */
  }
}

/** ¿Esta clave es la vigente de la cuenta? (se compara con el prefijo que guarda el back) */
export function isOwnApiKey(key: string, account: { hasApiKey: boolean; apiKeyPrefix?: string }) {
  return account.hasApiKey && !!account.apiKeyPrefix && key.trim().startsWith(account.apiKeyPrefix);
}

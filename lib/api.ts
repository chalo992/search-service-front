import type {
  Account,
  ChatMessage,
  Conversation,
  ConversationWithMessages,
  AdminAccount,
  AdminSite,
  AdminStats,
  Role,
  CrawledDocument,
  CreateSitePayload,
  GeneratedApiKey,
  Paginated,
  PreviewPayload,
  PreviewResult,
  SearchResult,
  Site,
  Snapshot,
  UpdateSitePayload,
} from '@/types/site';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

// El AuthContext registra acá cómo obtener el access token de Auth0.
type TokenGetter = () => Promise<string | undefined>;
let getToken: TokenGetter = async () => undefined;
let onUnauthorized: () => void = () => undefined;

export function configureAuth(tokenGetter: TokenGetter, unauthorizedHandler: () => void) {
  getToken = tokenGetter;
  onUnauthorized = unauthorizedHandler;
}

/** Headers de autenticación (los usa también el stream del chat). */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Traduce los errores de validación del back (class-validator, en inglés) a frases simples. */
const FIELD_MESSAGES: Record<string, string> = {
  url: 'La dirección web no es válida: tiene que empezar con http:// o https://',
  name: 'Falta el nombre del sitio',
  depth: '"¿Hasta dónde recorrer?" tiene que ser un número entre 1 y 10',
  frequency: '"¿Cada cuánto revisarlo?" tiene que ser de al menos 1 minuto',
  extractorScript: 'Falta el código que indica qué información guardar',
  pageResolverScript: 'El código para elegir enlaces no es válido',
  owner: 'Elegí a qué persona le pertenece el sitio',
  q: 'Escribí qué querés buscar (hasta 200 caracteres)',
  text: 'El mensaje está vacío o es demasiado largo',
};

function friendlyValidation(raw: string): string {
  const field = raw.match(/^(?:property\s+)?([a-zA-Z]+)\s+(must|should|has)/)?.[1];
  return (field && FIELD_MESSAGES[field]) || raw;
}

function friendlyError(status: number, raw: string | undefined, isSearch: boolean): string {
  if (status === 401) {
    return isSearch
      ? 'La clave de acceso no es válida. Revisala o creá una nueva en "Mi cuenta".'
      : 'Tu sesión venció. Volvé a iniciar sesión.';
  }
  if (status === 403) return raw || 'No tenés permiso para hacer esto.';
  if (status === 404) return 'No encontramos lo que buscabas. Puede que se haya borrado.';
  if (status >= 500) return 'Algo falló en el servidor. Probá de nuevo en unos minutos.';
  return raw || 'No se pudo completar la acción. Probá de nuevo.';
}

const CONNECTION_ERROR = 'No pudimos conectarnos con el servidor. Revisá tu conexión a internet o probá en unos minutos.';

async function handle<T>(res: Response, isSearch = false): Promise<T> {
  if (!res.ok) {
    let raw: string | undefined;
    try {
      const body = await res.json();
      if (body?.message) {
        const list: string[] = Array.isArray(body.message) ? body.message : [body.message];
        raw = [...new Set(list.map(friendlyValidation))].join('. ');
      }
    } catch {
      /* respuesta sin JSON */
    }
    throw new ApiError(friendlyError(res.status, raw, isSearch), res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Request autenticado con el JWT de Auth0. */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: 'no-store', ...init, headers });
  } catch {
    throw new ApiError(CONNECTION_ERROR, 0);
  }
  if (res.status === 401) onUnauthorized();
  return handle<T>(res);
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)));
  const s = p.toString();
  return s ? `?${s}` : '';
};

// ---------- Sitios ----------
export const getSites = () => request<Site[]>('/sites');
export const getSite = (id: string) => request<Site>(`/sites/${id}`);
export const createSite = (payload: CreateSitePayload) =>
  request<Site>('/sites', { method: 'POST', body: JSON.stringify(payload) });
export const updateSite = (id: string, payload: UpdateSitePayload) =>
  request<Site>(`/sites/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteSite = (id: string) => request<Site>(`/sites/${id}`, { method: 'DELETE' });
export const crawlSite = (id: string) =>
  request<{ siteId: string; message: string }>(`/sites/${id}/crawl`, { method: 'POST' });
export const previewSite = (payload: PreviewPayload) =>
  request<PreviewResult>('/sites/preview', { method: 'POST', body: JSON.stringify(payload) });

// ---------- Snapshots ("fotos") ----------
export const getSnapshots = (siteId: string, page = 1, limit = 20) =>
  request<Paginated<Snapshot>>(`/sites/${siteId}/snapshots${qs({ page, limit })}`);
export const getSnapshot = (id: string) => request<Snapshot>(`/snapshots/${id}`);
export const getSnapshotDocuments = (id: string, page = 1, limit = 20, q?: string) =>
  request<Paginated<CrawledDocument> & { snapshotId: string }>(
    `/snapshots/${id}/documents${qs({ page, limit, q: q?.trim() || undefined })}`,
  );

// ---------- Documentos ----------
export async function getDocumentsCount(): Promise<number> {
  const res = await request<Paginated<CrawledDocument>>(`/documents${qs({ page: 1, limit: 1 })}`);
  return res.total;
}

// ---------- Cuenta / API Key ----------
export const getAccount = () => request<Account>('/accounts/me');
export const generateApiKey = () => request<GeneratedApiKey>('/accounts/me/api-key', { method: 'POST' });
export const revokeApiKey = () => request<{ revoked: boolean }>('/accounts/me/api-key', { method: 'DELETE' });

// ---------- Búsqueda (usa la API Key, no el login) ----------
export async function search(
  q: string,
  apiKey: string,
  opts: { page?: number; limit?: number; allSnapshots?: boolean } = {},
): Promise<SearchResult> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/search${qs({ q, ...opts })}`, {
      cache: 'no-store',
      headers: { Authorization: apiKey },
    });
  } catch {
    throw new ApiError(CONNECTION_ERROR, 0);
  }
  return handle<SearchResult>(res, true);
}

// ---------- Administración (solo rol admin; el back responde 403 a los demás) ----------
export const getAdminStats = () => request<AdminStats>('/admin/stats');
export const getAdminAccounts = (opts: { page?: number; limit?: number; q?: string; role?: Role } = {}) =>
  request<Paginated<AdminAccount>>(`/admin/accounts${qs(opts)}`);
export const setAccountDisabled = (id: string, disabled: boolean) =>
  request<{ id: string; disabled: boolean }>(`/admin/accounts/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ disabled }),
  });
export const getAdminSites = (opts: { page?: number; limit?: number; q?: string; owner?: string } = {}) =>
  request<Paginated<AdminSite>>(`/admin/sites${qs(opts)}`);

// ---------- Chat de soporte ----------
export const getChatUnread = () => request<{ unread: number; conversations: number }>('/chat/unread');
// usuario
export const getMyChat = (before?: string) => request<ConversationWithMessages>(`/chat/me${qs({ before })}`);
export const sendMyMessage = (text: string) =>
  request<{ message: ChatMessage; conversation: Conversation }>('/chat/me/messages', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
export const markMyChatRead = () => request<{ unread: number }>('/chat/me/read', { method: 'POST' });
// admin
export const getConversations = (opts: { page?: number; limit?: number; q?: string } = {}) =>
  request<Paginated<Conversation>>(`/chat/conversations${qs(opts)}`);
export const startConversation = (userId: string) =>
  request<Conversation>('/chat/conversations', { method: 'POST', body: JSON.stringify({ userId }) });
export const getConversation = (id: string, before?: string) =>
  request<ConversationWithMessages>(`/chat/conversations/${id}${qs({ before })}`);
export const sendAdminMessage = (id: string, text: string) =>
  request<{ message: ChatMessage; conversation: Conversation }>(`/chat/conversations/${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
export const markConversationRead = (id: string) =>
  request<{ unread: number }>(`/chat/conversations/${id}/read`, { method: 'POST' });

export type CrawlStatus = 'running' | 'completed' | 'failed';

export interface Site {
  _id: string;
  name: string;
  url: string;
  depth: number;
  frequency: number; // minutos
  extractorScript: string;
  pageResolverScript?: string;
  active: boolean;
  owner?: string;
  // Estado del job de crawling
  nextRunAt?: string;
  lockedUntil?: string | null;
  lastRunAt?: string;
  lastStatus?: CrawlStatus;
  lastSnapshot?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSitePayload {
  name: string;
  url: string;
  depth: number;
  frequency: number;
  extractorScript: string;
  pageResolverScript?: string;
  active?: boolean;
  /** Solo admin: cuenta a la que se asigna el sitio */
  owner?: string;
}

export type UpdateSitePayload = Partial<CreateSitePayload>;

export interface PreviewPayload {
  url: string;
  extractorScript: string;
  pageResolverScript?: string;
}

export interface PreviewResult {
  url: string;
  status?: number;
  durationMs?: number;
  documents: Array<Pick<CrawledDocument, 'url' | 'name' | 'title' | 'description' | 'data'>>;
  links: string[];
  error?: string;
}

export interface Snapshot {
  _id: string;
  site: string | Pick<Site, '_id' | 'name' | 'url'>;
  status: CrawlStatus;
  startedAt: string;
  finishedAt?: string;
  pagesVisited: number;
  pagesFailed: number;
  documentsCount: number;
  crawlErrors?: { url: string; message: string }[];
}

export interface CrawledDocument {
  _id: string;
  site: string | Pick<Site, '_id' | 'name' | 'url'>;
  snapshot?: string;
  url: string;
  name?: string;
  title?: string;
  description?: string;
  data?: Record<string, unknown>;
  score?: number;
  createdAt?: string;
}

export interface Paginated<T> {
  page: number;
  limit: number;
  total: number;
  items: T[];
}

export interface SearchResult {
  query: string;
  page: number;
  limit: number;
  total: number;
  results: CrawledDocument[];
}

export type Role = 'user' | 'admin';

export interface Account {
  id: string;
  email?: string;
  name?: string;
  picture?: string;
  role: Role;
  hasApiKey: boolean;
  apiKeyPrefix?: string;
  apiKeyCreatedAt?: string;
}

export interface GeneratedApiKey {
  apiKey: string;
  apiKeyPrefix: string;
  apiKeyCreatedAt: string;
  message: string;
}

// ---------- Administración ----------
export interface AdminStats {
  accounts: { total: number; admins: number; users: number; disabled: number };
  sites: { total: number; active: number; running: number; failed: number };
  snapshots: number;
  documents: number;
}

export interface AdminAccount {
  _id: string;
  email?: string;
  name?: string;
  picture?: string;
  role: Role;
  disabled: boolean;
  hasApiKey: boolean;
  sitesCount: number;
  createdAt?: string;
  lastSeenAt?: string;
}

export interface SiteOwner {
  _id: string;
  name?: string;
  email?: string;
  picture?: string;
  role?: Role;
}

export type AdminSite = Omit<Site, 'owner' | 'extractorScript' | 'pageResolverScript'> & {
  owner?: SiteOwner | null;
};

// ---------- Chat ----------
export interface ChatMessage {
  _id: string;
  conversation: string;
  conversationUser: string;
  sender: string;
  senderRole: Role;
  senderName?: string;
  text: string;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  user: SiteOwner | string;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  lastMessageFrom?: Role;
  unreadForAdmin: number;
  unreadForUser: number;
  userLastReadAt?: string;
  adminLastReadAt?: string;
}

export interface ConversationWithMessages {
  conversation: Conversation;
  messages: ChatMessage[];
  hasMore: boolean;
}

export type ChatEvent =
  | { type: 'message'; userId: string; conversationId: string; message: ChatMessage }
  | { type: 'conversation'; userId: string; conversation: Conversation };

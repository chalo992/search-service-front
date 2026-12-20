'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  getConversation,
  getConversations,
  markConversationRead,
  sendAdminMessage,
  startConversation,
} from '@/lib/api';
import { relativeTime } from '@/lib/format';
import { useChat } from '@/contexts/ChatContext';
import { useToast } from '@/contexts/ToastContext';
import { AdminOnly } from '@/components/AdminOnly';
import { ChatThread, mergeMessages } from '@/components/ChatThread';
import type { ChatMessage, Conversation, SiteOwner } from '@/types/site';

export default function AdminChatPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<div className="card">Cargando…</div>}>
        <AdminInbox />
      </Suspense>
    </AdminOnly>
  );
}

const userOf = (c: Conversation | null | undefined): SiteOwner | null =>
  c && typeof c.user === 'object' ? c.user : null;
const userIdOf = (c: Conversation) => (typeof c.user === 'object' ? c.user._id : c.user);

function AdminInbox() {
  const router = useRouter();
  const params = useSearchParams();
  const selectedId = params.get('c');
  const startUser = params.get('user');
  const { subscribe, refreshUnread, status: streamStatus } = useChat();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;
  const conversationsRef = useRef<Conversation[]>([]);
  conversationsRef.current = conversations;

  const loadList = useCallback(() => {
    getConversations({ limit: 50, q: query || undefined })
      .then((res) => setConversations(res.items))
      .catch((err) => showToast(err instanceof Error ? err.message : 'No se pudieron cargar los mensajes', 'error'));
  }, [query, showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // ?user=<id> (desde la lista de usuarios): abre o crea la conversación con ese usuario
  useEffect(() => {
    if (!startUser) return;
    startConversation(startUser)
      .then((c) => router.replace(`/admin/chat?c=${c._id}`))
      .catch((err) => showToast(err instanceof Error ? err.message : 'No se pudo abrir la conversación', 'error'));
  }, [startUser, router, showToast]);

  const markRead = useCallback(
    (id: string) => {
      markConversationRead(id)
        .then(refreshUnread)
        .catch(() => undefined);
    },
    [refreshUnread],
  );

  // Cargar la conversación elegida
  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      setMessages([]);
      return;
    }
    setLoadingThread(true);
    getConversation(selectedId)
      .then((res) => {
        setSelected(res.conversation);
        setMessages(res.messages);
        setHasMore(res.hasMore);
        if (res.conversation.unreadForAdmin > 0) markRead(selectedId);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'No se pudo abrir la conversación', 'error'))
      .finally(() => setLoadingThread(false));
  }, [selectedId, markRead, showToast]);

  // Eventos en vivo: actualizan la lista y el hilo abierto
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === 'message') {
          if (event.conversationId === selectedRef.current) {
            setMessages((cur) => mergeMessages(cur, [event.message]));
            if (event.message.senderRole !== 'admin' && document.visibilityState === 'visible') {
              markRead(event.conversationId);
            }
          }
          return;
        }
        const conv = event.conversation;
        const known = conversationsRef.current.find((c) => c._id === conv._id);
        if (!known) {
          // Conversación nueva (primer mensaje de un usuario): recargar para traer sus datos
          if (conv.lastMessageAt) loadList();
        } else {
          setConversations((cur) => {
            const merged = { ...known, ...conv, user: known.user } as Conversation;
            return [merged, ...cur.filter((c) => c._id !== conv._id)];
          });
        }
        if (conv._id === selectedRef.current) {
          setSelected((cur) => (cur ? { ...cur, ...conv, user: cur.user } : cur));
        }
      }),
    [subscribe, markRead, loadList],
  );

  async function loadOlder() {
    if (!selectedId) return;
    const res = await getConversation(selectedId, messages[0]?._id);
    setMessages((cur) => mergeMessages(cur, res.messages));
    setHasMore(res.hasMore);
  }

  async function send(text: string) {
    if (!selectedId) return;
    try {
      const res = await sendAdminMessage(selectedId, text);
      setMessages((cur) => mergeMessages(cur, [res.message]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar', 'error');
      throw err;
    }
  }

  const user = userOf(selected);

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Mensajes</h1>
          <p>Lo que te escriben las personas, por ejemplo para pedir un sitio nuevo. Desde acá podés responderles y cargarles el sitio.</p>
        </div>
        <span className={`stream-dot ${streamStatus === 'open' ? 'on' : ''}`}>
          {streamStatus === 'open' ? 'En vivo' : 'Reconectando…'}
        </span>
      </div>

      <div className="inbox">
        <aside className="inbox-list">
          <input type="text" placeholder="Buscar persona…" value={q} onChange={(e) => setQ(e.target.value)} />
          {conversations.length === 0 && (
            <div className="chat-empty">
              {query ? 'No encontramos a nadie con ese nombre.' : 'Todavía nadie te escribió.'}
            </div>
          )}
          {conversations.map((c) => {
            const u = userOf(c);
            const active = c._id === selectedId;
            return (
              <button
                key={c._id}
                className={`inbox-item${active ? ' active' : ''}${c.unreadForAdmin ? ' unread' : ''}`}
                onClick={() => router.push(`/admin/chat?c=${c._id}`)}
              >
                {u?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.picture} alt="" className="avatar" referrerPolicy="no-referrer" />
                ) : (
                  <div className="avatar avatar-fallback">{(u?.name || u?.email || '?').charAt(0).toUpperCase()}</div>
                )}
                <div className="inbox-text">
                  <div className="inbox-top">
                    <b>{u?.name || u?.email || 'Usuario'}</b>
                    <span>{c.lastMessageAt ? relativeTime(c.lastMessageAt) : ''}</span>
                  </div>
                  <div className="inbox-preview">
                    {c.lastMessageFrom === 'admin' && <span className="sub">Vos: </span>}
                    {c.lastMessagePreview || <i>Sin mensajes</i>}
                  </div>
                </div>
                {c.unreadForAdmin > 0 && <span className="unread-badge">{c.unreadForAdmin}</span>}
              </button>
            );
          })}
        </aside>

        <section className="chat-card inbox-thread">
          {!selectedId ? (
            <div className="chat-empty big">Elegí una conversación de la izquierda.</div>
          ) : (
            <>
              <div className="chat-header">
                {user?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.picture} alt="" className="avatar" referrerPolicy="no-referrer" />
                ) : (
                  <div className="avatar avatar-fallback">{(user?.name || user?.email || '?').charAt(0).toUpperCase()}</div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div className="site-name">
                    {user?.name || '(sin nombre)'} {user && (user as { disabled?: boolean }).disabled && <span className="pill failed">Bloqueada</span>}
                  </div>
                  <div className="site-url">{user?.email}</div>
                </div>
                {selected && (
                  <div className="row-actions" style={{ marginLeft: 'auto' }}>
                    <Link href={`/admin/sites?owner=${userIdOf(selected)}`} className="btn btn-sm btn-ghost">
                      Ver sus sitios
                    </Link>
                    <Link href={`/sites/new?owner=${userIdOf(selected)}`} className="btn btn-sm btn-primary">
                      ＋ Crear sitio para este usuario
                    </Link>
                  </div>
                )}
              </div>
              <ChatThread
                messages={messages}
                myRole="admin"
                otherLastReadAt={selected?.userLastReadAt}
                hasMore={hasMore}
                loading={loadingThread}
                onLoadOlder={loadOlder}
                onSend={send}
                placeholder="Escribí tu respuesta…"
                emptyText="Todavía no hay mensajes en esta conversación."
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

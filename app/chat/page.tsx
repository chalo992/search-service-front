'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getMyChat, markMyChatRead, sendMyMessage } from '@/lib/api';
import { useAccount } from '@/contexts/AccountContext';
import { useChat } from '@/contexts/ChatContext';
import { useToast } from '@/contexts/ToastContext';
import { ChatThread, mergeMessages } from '@/components/ChatThread';
import type { ChatMessage, Conversation } from '@/types/site';

const SITE_REQUEST = `Hola, quiero agregar este sitio a mi cuenta:
• Nombre del sitio: 
• Dirección web (ej. https://www.ejemplo.com): 
• ¿Cada cuánto querés que se actualice? (cada hora, una vez por día…): 
• ¿Qué información te interesa? (ej. títulos y precios de los productos): `;

/** Chat del usuario con los administradores. */
export default function UserChatPage() {
  const { isAdmin, status } = useAccount();
  const router = useRouter();
  const { subscribe, refreshUnread, status: streamStatus } = useChat();
  const { showToast } = useToast();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<{ text: string; nonce: number } | undefined>();

  // Los admins usan la bandeja de entrada
  useEffect(() => {
    if (status === 'ready' && isAdmin) router.replace('/admin/chat');
  }, [status, isAdmin, router]);

  const markRead = useCallback(() => {
    markMyChatRead()
      .then(refreshUnread)
      .catch(() => undefined);
  }, [refreshUnread]);

  useEffect(() => {
    if (status !== 'ready' || isAdmin) return;
    getMyChat()
      .then((res) => {
        setConversation(res.conversation);
        setMessages(res.messages);
        setHasMore(res.hasMore);
        if (res.conversation.unreadForUser > 0) markRead();
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'No se pudo cargar el chat', 'error'))
      .finally(() => setLoading(false));
  }, [status, isAdmin, markRead, showToast]);

  // Mensajes en vivo
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === 'message') {
          setMessages((cur) => mergeMessages(cur, [event.message]));
          if (event.message.senderRole === 'admin' && document.visibilityState === 'visible') markRead();
        } else {
          setConversation((cur) => (cur ? { ...cur, ...event.conversation, user: cur.user } : event.conversation));
        }
      }),
    [subscribe, markRead],
  );

  async function loadOlder() {
    const res = await getMyChat(messages[0]?._id);
    setMessages((cur) => mergeMessages(cur, res.messages));
    setHasMore(res.hasMore);
  }

  async function send(text: string) {
    try {
      const res = await sendMyMessage(text);
      setMessages((cur) => mergeMessages(cur, [res.message]));
      setConversation((cur) => (cur ? { ...cur, ...res.conversation, user: cur.user } : res.conversation));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar', 'error');
      throw err;
    }
  }

  return (
    <div className="view active">
      <div className="page-head">
        <div>
          <h1>Mensajes</h1>
          <p>
            Escribile a un administrador. Contale qué sitios web querés tener en tu cuenta y él los carga por vos.
          </p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setDraft({ text: SITE_REQUEST, nonce: Date.now() })}>
            ＋ Solicitar un sitio
          </button>
        </div>
      </div>

      <div className="chat-card">
        <div className="chat-header">
          <div className="avatar avatar-fallback">◆</div>
          <div>
            <div className="site-name">Administradores</div>
            <div className="sub">Cualquier administrador puede responderte</div>
          </div>
          <span className={`stream-dot ${streamStatus === 'open' ? 'on' : ''}`} title={streamStatus === 'open' ? 'Conectado en tiempo real' : 'Reconectando…'}>
            {streamStatus === 'open' ? 'En vivo' : 'Reconectando…'}
          </span>
        </div>
        <ChatThread
          messages={messages}
          myRole="user"
          otherLastReadAt={conversation?.adminLastReadAt}
          hasMore={hasMore}
          loading={loading}
          onLoadOlder={loadOlder}
          onSend={send}
          draftRequest={draft}
          emptyText='Todavía no escribiste. Tocá "Solicitar un sitio" y te armamos el mensaje para que solo completes los datos.'
        />
      </div>
    </div>
  );
}

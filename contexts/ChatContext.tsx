'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getChatUnread } from '@/lib/api';
import { openChatStream, type StreamStatus } from '@/lib/chatStream';
import { useAccount } from '@/contexts/AccountContext';
import { useToast } from '@/contexts/ToastContext';
import type { ChatEvent } from '@/types/site';

type Listener = (event: ChatEvent) => void;

interface ChatContextValue {
  status: StreamStatus;
  unread: number;
  refreshUnread: () => void;
  /** Suscribirse a los eventos en vivo. Devuelve la función para desuscribirse. */
  subscribe: (listener: Listener) => () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

/** Mantiene UNA conexión en tiempo real por pestaña y la comparte con toda la app. */
export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { account, status: accountStatus } = useAccount();
  const { showToast } = useToast();
  const pathname = usePathname();
  const [status, setStatus] = useState<StreamStatus>('connecting');
  const [unread, setUnread] = useState(0);
  const listeners = useRef(new Set<Listener>());
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshUnread = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      getChatUnread()
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
    }, 250);
  }, []);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);

  const accountId = account?.id;
  const isAdmin = account?.role === 'admin';

  useEffect(() => {
    if (accountStatus !== 'ready' || !accountId) return;
    refreshUnread();
    const close = openChatStream(
      (event) => {
        listeners.current.forEach((l) => l(event));
        if (event.type === 'conversation') refreshUnread();
        // Aviso si llega un mensaje del otro lado y no se está mirando el chat
        if (event.type === 'message') {
          const fromOther = isAdmin ? event.message.senderRole !== 'admin' : event.message.senderRole === 'admin';
          const onChatPage = pathRef.current?.startsWith(isAdmin ? '/admin/chat' : '/chat');
          if (fromOther && !onChatPage) {
            showToast(`💬 ${event.message.senderName || 'Nuevo mensaje'}: ${event.message.text.slice(0, 60)}`);
          }
        }
      },
      (s) => {
        setStatus(s);
        if (s === 'open') refreshUnread(); // al reconectar, puede haber mensajes nuevos
      },
    );
    return close;
  }, [accountId, isAdmin, accountStatus, refreshUnread, showToast]);

  return (
    <ChatContext.Provider value={{ status, unread, refreshUnread, subscribe }}>{children}</ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat debe usarse dentro de <ChatProvider>');
  return ctx;
}

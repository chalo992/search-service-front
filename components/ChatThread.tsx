'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { ChatMessage, Role } from '@/types/site';

interface ChatThreadProps {
  messages: ChatMessage[];
  myRole: Role;
  /** Hasta cuándo leyó el otro lado (para el "Visto") */
  otherLastReadAt?: string;
  hasMore: boolean;
  loading?: boolean;
  onLoadOlder: () => Promise<void>;
  onSend: (text: string) => Promise<void>;
  placeholder?: string;
  /** Texto a insertar en el cuadro (ej. plantilla "Solicitar un sitio") */
  draftRequest?: { text: string; nonce: number };
  emptyText?: string;
}

const timeFmt = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

function dayLabel(date: Date) {
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (date.toDateString() === today.toDateString()) return 'Hoy';
  if (date.toDateString() === yesterday.toDateString()) return 'Ayer';
  return dayFmt.format(date);
}

export function ChatThread({
  messages,
  myRole,
  otherLastReadAt,
  hasMore,
  loading,
  onLoadOlder,
  onSend,
  placeholder = 'Escribí un mensaje…',
  draftRequest,
  emptyText = 'Todavía no hay mensajes.',
}: ChatThreadProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const lastId = messages[messages.length - 1]?._id;
  const prevScrollHeight = useRef<number | null>(null);

  // Al llegar un mensaje nuevo, bajar al final (si se cargaron anteriores, mantener la posición)
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (prevScrollHeight.current !== null) {
      el.scrollTop = el.scrollHeight - prevScrollHeight.current;
      prevScrollHeight.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastId, messages.length]);

  // El cuadro crece con el texto hasta el max-height del CSS; recién ahí aparece el scroll
  useLayoutEffect(() => {
    function fit() {
      const el = inputRef.current;
      const list = listRef.current;
      if (!el) return;
      const atBottom = !!list && list.scrollHeight - list.scrollTop - list.clientHeight < 40;
      el.style.height = 'auto';
      const full = el.scrollHeight + (el.offsetHeight - el.clientHeight); // + bordes
      el.style.height = `${full}px`;
      el.style.overflowY = full > el.offsetHeight + 1 ? 'auto' : 'hidden';
      // Al achicarse la lista, no perder de vista el último mensaje
      if (list && atBottom) list.scrollTop = list.scrollHeight;
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [text]);

  useEffect(() => {
    if (!draftRequest) return;
    setText(draftRequest.text);
    inputRef.current?.focus();
  }, [draftRequest]);

  async function send() {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    try {
      await onSend(value);
      setText('');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  async function loadOlder() {
    setLoadingOlder(true);
    prevScrollHeight.current = listRef.current?.scrollHeight ?? null;
    try {
      await onLoadOlder();
    } finally {
      setLoadingOlder(false);
    }
  }

  // Último mensaje propio, para mostrar "Visto"
  const lastMine = [...messages].reverse().find((m) => (myRole === 'admin' ? m.senderRole === 'admin' : m.senderRole !== 'admin'));
  const seen = !!(lastMine && otherLastReadAt && new Date(otherLastReadAt) >= new Date(lastMine.createdAt));

  let lastDay = '';
  return (
    <div className="chat-thread">
      <div className="chat-messages" ref={listRef}>
        {hasMore && (
          <button className="btn btn-sm btn-ghost chat-older" onClick={loadOlder} disabled={loadingOlder}>
            {loadingOlder ? 'Cargando…' : '↑ Mensajes anteriores'}
          </button>
        )}
        {loading && <div className="chat-empty">Cargando mensajes…</div>}
        {!loading && messages.length === 0 && <div className="chat-empty">{emptyText}</div>}
        {messages.map((m) => {
          const mine = myRole === 'admin' ? m.senderRole === 'admin' : m.senderRole !== 'admin';
          const date = new Date(m.createdAt);
          const day = dayLabel(date);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={m._id}>
              {showDay && <div className="chat-day">{day}</div>}
              <div className={`chat-row ${mine ? 'mine' : 'theirs'}`}>
                <div className="chat-bubble">
                  {!mine && <div className="chat-author">{m.senderName || (m.senderRole === 'admin' ? 'Administrador' : 'Usuario')}</div>}
                  <div className="chat-text">{m.text}</div>
                  <div className="chat-time">
                    {timeFmt.format(date)}
                    {mine && lastMine?._id === m._id && seen && <span className="chat-seen"> · Visto</span>}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="chat-composer">
        <textarea
          ref={inputRef}
          rows={2}
          value={text}
          maxLength={2000}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button className="btn btn-primary" onClick={send} disabled={sending || !text.trim()}>
          {sending ? 'Enviando…' : 'Enviar ➤'}
        </button>
      </div>
      <div className="chat-hint">Enter para enviar · Shift+Enter para un salto de línea</div>
    </div>
  );
}

/** Agrega mensajes sin duplicar (pueden llegar por el POST y por el stream). */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m._id, m]));
  incoming.forEach((m) => byId.set(m._id, m));
  return [...byId.values()].sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0));
}

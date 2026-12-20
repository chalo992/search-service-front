import { API_URL, authHeaders } from '@/lib/api';
import type { ChatEvent } from '@/types/site';

export type StreamStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

/**
 * Conexión en tiempo real al chat (Server-Sent Events).
 * Se usa fetch en lugar de EventSource para poder mandar el token en el header
 * Authorization (EventSource no permite headers). Se reconecta sola.
 */
export function openChatStream(
  onEvent: (event: ChatEvent) => void,
  onStatus: (status: StreamStatus) => void,
): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryMs = 1000;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const dispatch = (raw: string) => {
    let type = 'message';
    const data: string[] = [];
    for (const line of raw.split('\n')) {
      if (line.startsWith('event:')) type = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
    }
    if (!data.length || type === 'ping' || type === 'ready') return;
    try {
      onEvent(JSON.parse(data.join('\n')) as ChatEvent);
    } catch {
      /* evento mal formado: se ignora */
    }
  };

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    onStatus(retryMs === 1000 ? 'connecting' : 'reconnecting');
    try {
      const res = await fetch(`${API_URL}/chat/stream`, {
        headers: { Accept: 'text/event-stream', ...(await authHeaders()) },
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      onStatus('open');
      retryMs = 1000;

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value.replace(/\r/g, '');
        let idx: number;
        while ((idx = buffer.indexOf('\n\n')) >= 0) {
          dispatch(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 2);
        }
      }
    } catch {
      /* se reintenta abajo */
    }
    if (stopped) return;
    onStatus('reconnecting');
    timer = setTimeout(connect, retryMs);
    retryMs = Math.min(retryMs * 2, 15_000);
  };

  connect();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    controller?.abort();
    onStatus('closed');
  };
}

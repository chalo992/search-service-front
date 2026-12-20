import { STATUS_LABEL } from '@/lib/format';
import type { CrawlStatus } from '@/types/site';

export function StatusPill({ status }: { status?: CrawlStatus | 'paused' | 'active' | 'never' }) {
  if (!status || status === 'never') return <span className="pill paused">Sin revisar todavía</span>;
  if (status === 'active') return <span className="pill active">Activo</span>;
  if (status === 'paused') return <span className="pill paused">Pausado</span>;
  const cls = status === 'completed' ? 'active' : status === 'failed' ? 'failed' : 'running';
  return <span className={`pill ${cls}`}>{STATUS_LABEL[status] ?? status}</span>;
}

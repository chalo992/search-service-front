import type { CrawlStatus, Site } from '@/types/site';

const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' });

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : dateFmt.format(d);
}

/** "hace 5 min" / "en 2 h" */
export function relativeTime(value?: string | null, now = Date.now()): string {
  if (!value) return '—';
  const diff = new Date(value).getTime() - now;
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [86_400_000, 'd'],
    [3_600_000, 'h'],
    [60_000, 'min'],
  ];
  let text = 'unos segundos';
  for (const [ms, label] of units) {
    if (abs >= ms) {
      text = `${Math.round(abs / ms)} ${label}`;
      break;
    }
  }
  return diff >= 0 ? `en ${text}` : `hace ${text}`;
}

export function duration(start?: string, end?: string): string {
  if (!start || !end) return '—';
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (ms < 1000) return `${ms} ms`;
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function isRunning(site: Pick<Site, 'lockedUntil'>, now = Date.now()): boolean {
  return !!site.lockedUntil && new Date(site.lockedUntil).getTime() > now;
}

export const STATUS_LABEL: Record<CrawlStatus, string> = {
  running: 'Revisando',
  completed: 'Revisado',
  failed: 'Con problemas',
};

export function siteName(site: unknown): string | undefined {
  return site && typeof site === 'object' && 'name' in site ? String((site as { name: string }).name) : undefined;
}

/** Explica la profundidad de crawling en palabras simples. */
export function depthLabel(depth: number): string {
  if (depth <= 1) return 'Solo la página de inicio';
  const levels = depth - 1;
  return `Inicio + ${levels} ${levels === 1 ? 'nivel' : 'niveles'} de enlaces`;
}

'use client';

import { useToast } from '@/contexts/ToastContext';

export function CopyButton({ value, label = 'Copiar' }: { value: string; label?: string }) {
  const { showToast } = useToast();
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          showToast('Copiado al portapapeles');
        } catch {
          showToast('No se pudo copiar');
        }
      }}
    >
      {label}
    </button>
  );
}

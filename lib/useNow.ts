'use client';

import { useEffect, useState } from 'react';

/** Fecha actual que se actualiza sola (para "hace 5 min" / "en 2 h"). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, getAccount } from '@/lib/api';
import type { Account } from '@/types/site';

type AccountStatus = 'loading' | 'ready' | 'disabled' | 'error';

interface AccountContextValue {
  account: Account | null;
  status: AccountStatus;
  error: string | null;
  /** El rol viene SIEMPRE del back (colección accounts); el front solo lo usa para mostrar u ocultar opciones. */
  isAdmin: boolean;
  refresh: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [status, setStatus] = useState<AccountStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setAccount(await getAccount());
      setStatus('ready');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la cuenta');
      setStatus(err instanceof ApiError && err.status === 403 ? 'disabled' : 'error');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <AccountContext.Provider value={{ account, status, error, isAdmin: account?.role === 'admin', refresh }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount debe usarse dentro de <AccountProvider>');
  return ctx;
}

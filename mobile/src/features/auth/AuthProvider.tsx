import React, { createContext, useContext, useEffect, useState } from 'react';
import { onSessionChange, refreshSession, sessionNow } from '../../services/api';
import type { Session } from '../../types';

const Context = createContext<{ session: Session | null; ready: boolean }>({ session: null, ready: false });
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(sessionNow());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    const unsubscribe = onSessionChange(s => { if (mounted) setSession(s); });
    void refreshSession().catch(() => {}).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; unsubscribe(); };
  }, []);
  return <Context.Provider value={{ session, ready }}>{children}</Context.Provider>;
}
export const useAuth = () => useContext(Context);

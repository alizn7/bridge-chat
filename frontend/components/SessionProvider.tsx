'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, api, clearToken, getToken } from '@/lib/api';
import { clearDrafts } from '@/lib/browser';
import { closeSocket } from '@/lib/socket';
import type { Me } from '@/lib/types';
import { LogoMark } from './Logo';

interface Session {
  me: Me;
  setMe: (me: Me) => void;
  logout: () => void;
}

const Context = createContext<Session | null>(null);

export const useSession = () => {
  const value = useContext(Context);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
};

export default function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');

  const logout = useCallback(() => {
    clearToken();
    clearDrafts();
    closeSocket();
    window.location.replace('/auth/login');
  }, []);

  const load = useCallback(() => {
    setError('');
    api
      .me()
      .then(({ user }) => setMe(user))
      .catch((e: ApiError) => {
        if (e.status === 401) {
          clearToken();
          router.replace(`/auth/login?next=${encodeURIComponent(window.location.pathname)}`);
        } else setError(e.message);
      });
  }, [router]);

  useEffect(() => {
    if (getToken()) load();
    else router.replace(`/auth/login?next=${encodeURIComponent(pathname)}`);
    // Only on first mount: moving between pages must not reload the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(() => (me ? { me, setMe, logout } : null), [me, logout]);

  if (!value) {
    return (
      <div className="grid h-dvh place-items-center bg-canvas p-6 text-center text-white">
        <div role="status">
          <LogoMark className={`mx-auto h-16 w-16 ${error ? '' : 'animate-pulse'}`} />
          {error ? (
            <>
              <p className="mb-5 mt-6">{error}</p>
              <button className="btn btn-primary" onClick={load}>
                تلاش دوباره
              </button>
            </>
          ) : (
            <span className="sr-only">در حال ورود</span>
          )}
        </div>
      </div>
    );
  }
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

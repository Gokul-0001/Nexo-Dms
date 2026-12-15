import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Member, PageKey, Role } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { useQuery } from '@/shared/hooks/useQuery';

interface AuthCtx {
  user: Member | null;
  role: Role | null;
  ready: boolean;
  login: (e: string, p: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (page: PageKey, action?: 'view' | 'create' | 'edit' | 'delete') => boolean;
}

const Auth = createContext<AuthCtx>(null as unknown as AuthCtx);

export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Member | null>(null);
  const [ready, setReady] = useState(false);
  const roles = useQuery(() => api.listRoles());
  useEffect(() => {
    api.currentUser().then((u) => {
      setUser(u);
      setReady(true);
    });
  }, []);
  const role = useMemo(() => roles.data?.find((r) => r.id === user?.roleId) ?? null, [roles.data, user]);
  const login = useCallback(async (e: string, p: string) => {
    setUser(await api.login(e, p));
  }, []);
  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);
  const can = useCallback(
    (page: PageKey, action: 'view' | 'create' | 'edit' | 'delete' = 'view') => !!role?.permissions[page]?.[action],
    [role],
  );
  return <Auth.Provider value={{ user, role, ready, login, logout, can }}>{children}</Auth.Provider>;
}

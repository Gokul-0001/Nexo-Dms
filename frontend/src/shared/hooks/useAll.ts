import { Client, Member, Role } from '@/shared/types/index';
import { Content, MarketingPlan } from '@/features/marketing/types';
import { api } from '@/shared/api/index';
import { useQuery } from '@/shared/hooks/useQuery';

export function useAll() {
  const c = useQuery(() => api.listClients());
  const p = useQuery(() => api.listPlans());
  const k = useQuery(() => api.listContent());
  const m = useQuery(() => api.listMembers());
  const r = useQuery(() => api.listRoles());
  const loaded = !!(c.data && p.data && k.data && m.data && r.data);
  return {
    loaded,
    clients: (c.data ?? []) as Client[],
    plans: (p.data ?? []) as MarketingPlan[],
    contents: (k.data ?? []) as Content[],
    members: (m.data ?? []) as Member[],
    roles: (r.data ?? []) as Role[],
  };
}

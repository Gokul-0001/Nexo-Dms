import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useAll } from '@/shared/hooks/useAll';
import { crumbsFor } from '../navigation';

/** Breadcrumb trail for the current page, with the client name on client and plan pages. */
export function useCrumbs() {
  const { pathname } = useLocation();
  const { clients, plans, contents } = useAll();
  return useMemo(() => {
    const [, section, sub, id] = pathname.split('/');
    let detail: string | undefined;
    if (section === 'clients' && sub) detail = clients.find((c) => c.id === sub)?.businessName;
    if (section === 'marketing' && sub === 'plans' && id) {
      const p = plans.find((x) => x.id === id);
      detail = p ? (clients.find((c) => c.id === p.clientId)?.businessName ?? 'Plan') : undefined;
    }
    if (section === 'marketing' && sub === 'content' && id) detail = contents.find((x) => x.id === id)?.name;
    if (section === 'billing' && sub) detail = 'Invoice';
    return crumbsFor(pathname, detail);
  }, [pathname, clients, plans, contents]);
}

import type { NavItem, ServiceNav } from '@/shared/types';
import { marketingNav } from '@/features/marketing/navigation';

// To add a service: create features/<service>/navigation.ts + routes.tsx and register them here and in routes.tsx.
export const mainNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dash', page: 'dashboard' },
  { to: '/clients', label: 'Clients', icon: 'clients', page: 'clients' },
];
export const leadsNav: NavItem[] = [
  { to: '/leads', label: 'Leads', icon: 'leads', page: 'leads' },
  { to: '/meetings', label: 'Meetings & Calls', icon: 'meetings', page: 'meetings' },
];
export const services: ServiceNav[] = [marketingNav];
export const teamNav: NavItem[] = [
  { to: '/team/members', label: 'Members', icon: 'members', page: 'members' },
  { to: '/team/roles', label: 'Roles & Access', icon: 'roles', page: 'roles' },
];
export const financeNav: NavItem[] = [
  { to: '/billing', label: 'Billing', icon: 'billing', page: 'billing' },
  { to: '/expenses', label: 'Expenses', icon: 'expenses', page: 'expenses' },
];
export const payrollNav: NavItem[] = [
  { to: '/payroll', label: 'Payroll', icon: 'payroll', page: 'payroll' },
  { to: '/payments', label: 'Payment Tracking', icon: 'payments', page: 'payments' },
];
export const systemNav: NavItem[] = [
  { to: '/reports', label: 'Reports', icon: 'reports', page: 'reports' },
  { to: '/activity', label: 'Activity Log', icon: 'activity', page: 'activity' },
  { to: '/settings', label: 'Settings', icon: 'settings', page: 'settings' },
];

export interface Crumb {
  label: string;
  to?: string;
}

interface FlatItem extends NavItem {
  group?: string;
}

const flat: FlatItem[] = [
  ...mainNav,
  ...leadsNav.map((i) => ({ ...i, group: 'Leads' })),
  ...services.flatMap((s) => s.items.map((i) => ({ ...i, group: s.label }))),
  ...teamNav.map((i) => ({ ...i, group: 'Team' })),
  ...financeNav.map((i) => ({ ...i, group: 'Finance' })),
  ...payrollNav.map((i) => ({ ...i, group: 'Payroll' })),
  ...systemNav.map((i) => ({ ...i, group: 'System' })),
];

/**
 * Breadcrumb trail for the current URL, e.g. Dashboard / Marketing / Plans / Bloom Cafe.
 * `detailLabel` names the record on a detail page (client name, plan name).
 */
export function crumbsFor(path: string, detailLabel?: string): Crumb[] {
  if (path === '/') return [{ label: 'Dashboard' }];
  const hit = flat
    .filter((i) => i.to !== '/' && (path === i.to || path.startsWith(i.to + '/')))
    .sort((a, b) => b.to.length - a.to.length)[0];
  const trail: Crumb[] = [{ label: 'Dashboard', to: '/' }];
  if (!hit) return [...trail, { label: 'Page not found' }];
  const isDetail = path !== hit.to;
  if (hit.group) trail.push({ label: hit.group });
  trail.push(isDetail ? { label: hit.label, to: hit.to } : { label: hit.label });
  if (isDetail) trail.push({ label: detailLabel ?? 'Details' });
  return trail;
}

/** Page title for the top bar: the name of the page you are in, e.g. "Plans" (also on a plan's detail page). */
export function titleFor(path: string): string {
  const c = crumbsFor(path);
  const prev = c[c.length - 2];
  const onDetail = !!prev?.to && prev.to !== '/';
  return (onDetail ? prev : c[c.length - 1]).label;
}

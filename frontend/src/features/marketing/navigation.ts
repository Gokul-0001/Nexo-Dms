import type { ServiceNav } from '@/shared/types';

/** Sidebar section for the Marketing service. Add a similar file for each future service. */
export const marketingNav: ServiceNav = {
  key: 'marketing',
  label: 'Marketing',
  icon: 'ads',
  items: [
    { to: '/marketing/plans', label: 'Plans', icon: 'plans', page: 'plans' },
    { to: '/marketing/calendar', label: 'Calendar', icon: 'calendar', page: 'calendar' },
    { to: '/marketing/content', label: 'Content', icon: 'content', page: 'content' },
    { to: '/marketing/ads', label: 'Ads & Leads', icon: 'ads', page: 'ads' },
    { to: '/marketing/tasks', label: 'My Tasks', icon: 'tasks', page: 'tasks' },
  ],
};

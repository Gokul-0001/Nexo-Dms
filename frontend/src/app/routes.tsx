import type { AppRoute } from '@/shared/types';
import { clientRoutes } from '@/features/clients/routes';
import { marketingRoutes } from '@/features/marketing/routes';
import { teamRoutes } from '@/features/team/routes';
import { financeRoutes } from '@/features/finance/routes';
import { salesRoutes } from '@/features/sales/routes';
import { payrollRoutes } from '@/features/payroll/routes';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { ReportsPage } from '@/features/reports/pages/ReportsPage';
import { ActivityPage } from '@/features/activity/pages/ActivityPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';

export const routes: AppRoute[] = [
  { path: '', page: 'dashboard', element: <DashboardPage /> },
  ...clientRoutes,
  ...salesRoutes,
  ...payrollRoutes,
  ...marketingRoutes,
  ...teamRoutes,
  ...financeRoutes,
  { path: 'reports', page: 'reports', element: <ReportsPage /> },
  { path: 'activity', page: 'activity', element: <ActivityPage /> },
  { path: 'settings', page: 'settings', element: <SettingsPage /> },
];

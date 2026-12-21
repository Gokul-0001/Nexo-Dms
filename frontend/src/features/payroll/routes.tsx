import type { AppRoute } from '@/shared/types';
import { PayrollPage } from './pages/PayrollPage';
import { PaymentsPage } from './pages/PaymentsPage';

export const payrollRoutes: AppRoute[] = [
  { path: 'payroll', page: 'payroll', element: <PayrollPage /> },
  { path: 'payments', page: 'payments', element: <PaymentsPage /> },
];
